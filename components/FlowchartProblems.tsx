import { Alert02Icon } from "@hugeicons/core-free-icons";
import type { ParsedGraph } from "@/lib/mermaid";
import { Icon } from "./Icon";

const SHOWN = 3;

type Props = {
  graph: ParsedGraph;
  /** Names of tasks stuck in a loop. */
  looped: string[];
  onGoToLine: (line: number) => void;
  onUseExample: () => void;
};

/** What is wrong with the text and what to do about it, under the text box. */
export function FlowchartProblems({ graph, looped, onGoToLine, onUseExample }: Props) {
  const { unsupported, errors } = graph;
  const summary = unsupported
    ? `This is a ${unsupported}, not a flowchart`
    : errors.length
      ? `${errors.length === 1 ? "1 line" : `${errors.length} lines`} couldn’t be read`
      : looped.length
        ? "Some tasks block each other in a loop"
        : "";
  return (
    <div id="source-messages" className="messages">
      {/* Only this sentence is announced, so typing doesn't read out every problem again. */}
      <p className="messages-title" role="status">
        {summary && (
          <>
            <Icon icon={Alert02Icon} /> {summary}
          </>
        )}
      </p>
      {unsupported && (
        <>
          <p>Graph Tree only reads flowcharts, so there are no tasks to show. Your text hasn’t been changed.</p>
          <button type="button" onClick={onUseExample}>Replace with an example</button>
        </>
      )}
      {errors.length > 0 && (
        <>
          <ul>
            {errors.slice(0, SHOWN).map((e) => (
              <li key={e.line}>
                <button type="button" className="button-link" onClick={() => onGoToLine(e.line)}>Line {e.line}</button>
                <span>{e.message}</span>
              </li>
            ))}
          </ul>
          {errors.length > SHOWN && <p>{errors.length - SHOWN} more after these.</p>}
        </>
      )}
      {looped.length > 0 && <p>Remove one arrow from the loop to unblock {looped.join(", ")}.</p>}
    </div>
  );
}
