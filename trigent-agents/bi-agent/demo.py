"""
TrigentAI BI Agent - Interactive Demo
Run this script to test the agent interactively.
"""

import asyncio
import os
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables
env_path = Path(__file__).parent / ".env"
load_dotenv(env_path)

# Import after env is loaded
from agent import BIAgent


def print_header():
    """Print the header."""
    print("\n" + "=" * 60)
    print("  🧠 TrigentAI Business Intelligence Agent")
    print("  " + "-" * 56)
    print("  Powered by Google ADK & Gemini 2.0")
    print("=" * 60 + "\n")


def print_help():
    """Print help information."""
    print("""
Available Commands:
  help     - Show this help message
  clear    - Clear conversation history
  tools    - List available tools
  exit     - Exit the demo

Example Queries:
  📊 "Analyze the sales data in my spreadsheet"
  📧 "Search my emails for invoices from last week"
  📈 "Create a bar chart of revenue by quarter"
  🔍 "Research competitors in the CRM market"
  📅 "What meetings do I have this week?"
  📰 "Find recent news about AI in business"
""")


async def main():
    """Main function to run the interactive demo."""
    print_header()
    
    # Check for required environment variables
    project_id = os.getenv("GOOGLE_CLOUD_PROJECT")
    credentials = os.getenv("GOOGLE_APPLICATION_CREDENTIALS")
    
    if not project_id:
        print("⚠️  Warning: GOOGLE_CLOUD_PROJECT not set in .env")
        print("   The agent will run in demo mode with limited functionality.\n")
    
    if not credentials:
        print("⚠️  Warning: GOOGLE_APPLICATION_CREDENTIALS not set in .env")
        print("   The agent will run in demo mode with limited functionality.\n")
    
    # Initialize agent
    print("Initializing agent...")
    try:
        agent = BIAgent()
        print("✓ Agent initialized successfully!\n")
    except Exception as e:
        print(f"❌ Failed to initialize agent: {e}")
        print("   Running in demo mode...\n")
        agent = None
    
    print_help()
    
    # Interactive loop
    while True:
        try:
            user_input = input("\n🎯 You: ").strip()
            
            if not user_input:
                continue
            
            # Handle special commands
            if user_input.lower() == "exit":
                print("\n👋 Goodbye!")
                break
            
            if user_input.lower() == "help":
                print_help()
                continue
            
            if user_input.lower() == "clear":
                if agent:
                    agent.clear_history()
                print("✓ Conversation history cleared.")
                continue
            
            if user_input.lower() == "tools":
                print("\nAvailable Tools:")
                print("  📄 Document Analysis - Analyze CSV, Excel, PDF, Word files")
                print("  📧 Google Workspace - Gmail, Drive, Sheets, Docs, Calendar")
                print("  🔍 Web Search - Search web, news, competitor analysis")
                print("  📊 Visualization - Create charts, dashboards, KPIs")
                continue
            
            # Process query
            if agent:
                print("\n🤔 Thinking...")
                try:
                    response = await agent.query(user_input)
                    print(f"\n🤖 Agent: {response}")
                except Exception as e:
                    print(f"\n❌ Error: {e}")
            else:
                # Demo mode response
                print("\n🤖 Agent: [Demo Mode]")
                print(f"   Received query: '{user_input}'")
                print("   Configure Google Cloud credentials to enable full functionality.")
                
        except KeyboardInterrupt:
            print("\n\n👋 Goodbye!")
            break
        except EOFError:
            print("\n\n👋 Goodbye!")
            break


if __name__ == "__main__":
    asyncio.run(main())
