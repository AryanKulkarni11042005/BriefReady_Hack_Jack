// All the text about the team and the product. Edit it here.

export const appTitle = "BriefReady by Hack_Jack";

export const about = {
  sidebarLink: "Built by Hack_Jack",
  summary:
    "Paste a client's message and see what is confirmed, what is unclear and what is missing.",
  exampleButton: "Try an example",
  code: {
    label: "View the code on GitHub",
    url: "https://github.com/AryanKulkarni11042005/BriefReady_Hack_Jack",
  },

  teamTitle: "Team",
  team: [
    {
      name: "Aditya Chavan",
      role: "AI and backend",
      work: "Gemini and Groq, quote check, API.",
    },
    {
      name: "Aryan Kulkarni",
      role: "Frontend and UX",
      work: "API contract, all screens, connecting to the backend.",
    },
    {
      name: "Harshal Bangar",
      role: "Database and testing",
      work: "Supabase, save and load, test messages.",
    },
  ],

  lists: [
    {
      title: "What we built in Round 2",
      lines: [
        "Confirmed, Unclear and Missing, with the client's exact words",
        "Quote check that removes points when the client never wrote the quote",
        "Editable brief and checklist",
        "Client questions, most important first",
        "Message to the client, long and short",
        "Save, reopen and delete a project",
        "Groq as a backup if Gemini fails",
      ],
    },
    {
      title: "Coming in Round 3",
      lines: ["Project Memory", "Understanding Check", "AI Writer"],
    },
    {
      title: "Good to know",
      lines: [
        "There is no login yet, so anyone with a project's link can open and edit it.",
        "Messages are sent to Gemini or Groq, and voice notes to Groq.",
        "AI can make mistakes, so always review the result.",
      ],
    },
    {
      title: "Built with",
      lines: ["Next.js", "FastAPI", "Gemini", "Groq", "Supabase"],
    },
  ],
};
