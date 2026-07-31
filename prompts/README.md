# prompts/

Home for the prompt templates that will drive the planner/agent/worker layers once they're implemented (`backend/src/planner`, `backend/src/agents`, `backend/src/worker`) — e.g. the prompt used to turn a testing goal into a task plan, or to summarize a test run into a report. Keeping these as version-controlled files (rather than inline strings) makes prompt changes reviewable and diffable.

Empty for now — no agent logic exists yet to consume prompts.
