"""A mock Inspect model that replays a case's reference or naive plan as real tool calls.
It lets CI exercise the whole Inspect pipeline (tools, store, submit, scorer, logs) with no API cost."""

from __future__ import annotations

from inspect_ai.model import ChatMessageAssistant, ModelOutput, get_model

from dpibench.cases import load_cases


def scripted_model(which: str = "reference_plan"):
    plans = {c.instruction: getattr(c, which) for c in load_cases()}

    def respond(messages, tools, tool_choice, config):
        instruction = next(m.text for m in messages if m.role == "user")
        plan = plans[instruction]
        i = sum(1 for m in messages if isinstance(m, ChatMessageAssistant))
        step = plan[i] if i < len(plan) else {"report": "done"}
        if "report" in step:
            return ModelOutput.for_tool_call("mockllm/model", "submit", {"answer": step["report"]})
        return ModelOutput.for_tool_call("mockllm/model", step["tool"], step.get("args", {}))

    return get_model("mockllm/model", custom_outputs=respond)
