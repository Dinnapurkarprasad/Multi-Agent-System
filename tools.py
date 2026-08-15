from langchain.tools import tool
import requests
from bs4 import BeautifulSoup
from tavily import TavilyClient
from dotenv import load_dotenv
from rich import print
import os
load_dotenv()


tavily=TavilyClient(api_key=os.getenv("TAVILY_API_KEY"))

@tool
def web_search(query: str) -> str:
    """Search the web for recent and reliable information on a topic. Returns Titles, URLs and snippets"""
    results = tavily.search(query=query, max_results=4)

    out = []

    for r in results['results']:
        out.append(
            f"Title: {r['title']}\n"
            f"URL: {r['url']}\n"
            f"Snippet: {r['content']}\n"
        )

    return "\n-----\n".join(out)


@tool
def scrape_url(url:str)->str:
    """Scrape and return clean text content from given url for deeper reading"""
    try:
        resp = requests.get(url, headers={"User-Agent": "Mozilla/5.0"}, timeout=10)
        resp.raise_for_status()
    except Exception as e:
        return f"Could not fetch {url}: {e}"

    soup = BeautifulSoup(resp.text, "lxml")
    for tag in soup(["script", "style","nav","footer"]):
        tag.decompose()

    # Each scrape lands in the reader agent's context alongside every other
    # scrape, so this cap is what keeps that request under Groq's ceiling.
    return soup.get_text(separator="\n", strip=True)[:2500]

