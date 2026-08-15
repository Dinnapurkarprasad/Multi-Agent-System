from langchain_core.runnables import RunnableLambda, RunnablePassthrough
from agents import (
    build_search_agent,
    build_reader_agent,
    section_chain,
    critic_chain,
    SECTIONS,
)

search_agent = build_search_agent()
reader_agent = build_reader_agent()

# Hard ceiling on what any single LLM request carries. Groq free tier allows
# 8000 tokens per request; ~8000 chars is roughly 2000 tokens, leaving room for
# the prompt and the model's own output.
RESEARCH_LIMIT = 8000


def _run(agent, text: str) -> str:
    """Invoke an agent and pull the text out of its last message."""
    result = agent.invoke({"messages": [("user", text)]})
    return result["messages"][-1].content


def find_sources(d: dict) -> str:
    return _run(
        search_agent,
        f"Research this topic: {d['topic']}\n\n"
        "Cover fundamentals, applications, and current state. "
        "Return every source you find."
    )


def read_sources(d: dict) -> str:
    return _run(
        reader_agent,
        f"Topic: {d['topic']}\n\n"
        f"Search results:\n{d['sources']}\n\n"
        "Scrape the most relevant URLs and return the detailed content, "
        "keeping numbers, dates, names and comparisons intact."
    )


def write_report(d: dict) -> str:
    """Write and edit one section at a time, then stitch them together."""
    research = d["research"][:RESEARCH_LIMIT]
    parts = []

    for name, spec in SECTIONS:
        draft = section_chain.invoke({
            "topic": d["topic"],
            "section_name": name,
            "section_spec": spec,
            "research": research,
        })
        polished = critic_chain.invoke({
            "topic": d["topic"],
            "research": research,
            "section": draft,
        })
        parts.append(polished.strip())

    return "\n\n".join(parts)


# search -> read -> write each section -> assemble
pipeline = (
    RunnablePassthrough.assign(sources=RunnableLambda(find_sources))
    | RunnablePassthrough.assign(research=RunnableLambda(read_sources))
    | RunnableLambda(write_report)
)


if __name__ == "__main__":
    import sys

    topic = " ".join(sys.argv[1:]) or "Groq LPU vs Nvidia GPU for LLM inference"
    report = pipeline.invoke({"topic": topic})

    with open("report.md", "w", encoding="utf-8") as f:
        f.write(report)

    print(report)
    print("\n--- saved to report.md ---")
