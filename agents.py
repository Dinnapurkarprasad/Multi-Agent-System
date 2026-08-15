from langchain.agents import create_agent
from langchain_groq import ChatGroq
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser
from tools import web_search, scrape_url
from dotenv import load_dotenv

load_dotenv()

# Model split: tool-calling is an easy job, so the agent loops run on the small
# fast model. Writing is where quality matters, so that gets the 70b.
agent_llm = ChatGroq(
    model="llama-3.1-8b-instant",
    temperature=0,
    max_retries=8,
    max_tokens=2000,        # keeps the reader's dump from blowing the next request
)

writer_llm = ChatGroq(
    model="llama-3.3-70b-versatile",
    temperature=0,
    max_retries=8,
    max_tokens=1500,        # per SECTION, not per report
)

#1st agent
def build_search_agent():
    return create_agent(
        model=agent_llm,
        tools=[web_search],
        system_prompt=(
            "You are a research scout. Run 3 web_search calls on different angles "
            "of the topic: fundamentals, real-world applications, and current "
            "state or limitations.\n\n"
            "Return every result as a plain list of Title / URL / Snippet. "
            "Do not summarise — the next agent needs the raw list."
        ),
    )

#2nd agent

def build_reader_agent():
    return create_agent(
        model=agent_llm,
        tools=[scrape_url],
        system_prompt=(
            "You are a research reader. Scrape the 4 most relevant URLs you are "
            "given, one scrape_url call per URL. Skip any that fail.\n\n"
            "Then return the material organised by source, preserving concrete "
            "details: numbers, dates, percentages, named techniques, model names, "
            "company names, comparisons, pros and cons. Keep each URL next to the "
            "facts that came from it."
        ),
    )


# One request per section keeps every call far under the token ceiling.
SECTIONS = [
    ("Introduction",
     "2-3 paragraphs: what the topic is, why it matters, what this report covers. "
     "Start with a level-1 heading '# <Report Title>' then a '> one-line summary' "
     "blockquote, then '## 1. Introduction'."),

    ("Key Concepts",
     "Heading '## 2. Key Concepts'. A markdown table with columns "
     "Concept | What It Means | Why It Matters, at least 5 rows. "
     "Add one short paragraph before the table."),

    ("How It Works",
     "Heading '## 3. How It Works'. Two paragraphs of prose, then a numbered "
     "breakdown of the main stages or components with a sentence each."),

    ("Applications",
     "Heading '## 4. Applications'. A markdown table with columns "
     "Domain | Use Case | Real Example | Source, at least 5 rows."),

    ("Current State",
     "Heading '## 5. Current State & Recent Developments'. Prose with specific "
     "dates, versions, model names and numbers wherever the research provides them."),

    ("Limitations",
     "Heading '## 6. Limitations & Challenges'. A markdown table with columns "
     "Challenge | Impact | Mitigation, at least 4 rows."),

    ("Conclusion",
     "Heading '## 7. Conclusion'. Two paragraphs on what the findings add up to "
     "and where things are heading. No table."),

    ("Sources",
     "Heading '## 8. Sources'. A numbered list of every URL that appears in the "
     "research, each with its title and one line on what it contributed."),
]

section_prompt = ChatPromptTemplate.from_messages([
    ("system",
     "You are a senior research analyst writing ONE section of a larger report. "
     "Use ONLY the research provided. Output raw markdown — no code fences, no "
     "preamble, no commentary. Write only the section requested; the other "
     "sections are handled separately, so do not repeat them.\n\n"
     "Rules:\n"
     "- Use real markdown table syntax with pipes and a separator row.\n"
     "- Prefer specifics over generalities: numbers, dates, names, percentages.\n"
     "- Cite sources inline as [1], [2] by their order in the research.\n"
     "- If the research does not cover this section, write what it does cover "
     "and state plainly what is missing. Never invent facts."),
    ("human",
     "Topic: {topic}\n\n"
     "Section to write: {section_name}\n"
     "Requirements for this section:\n{section_spec}\n\n"
     "Research:\n{research}")
])

section_chain = section_prompt | writer_llm | StrOutputParser()


# The critic runs per section too — one pass over the whole report would be
# larger than a single request is allowed to be.
critic_prompt = ChatPromptTemplate.from_messages([
    ("system",
     "You are a research editor. Return an improved version of this ONE report "
     "section. Output raw markdown only — no code fences, no commentary.\n\n"
     "Fix:\n"
     "- Claims not supported by the research (delete them)\n"
     "- Tables with fewer rows than required, or broken pipe syntax\n"
     "- Vague statements where the research has a specific number, date or name\n\n"
     "Keep the same heading. Never shorten the section."),
    ("human",
     "Topic: {topic}\n\nResearch:\n{research}\n\nDraft section:\n{section}")
])

critic_chain = critic_prompt | writer_llm | StrOutputParser()
