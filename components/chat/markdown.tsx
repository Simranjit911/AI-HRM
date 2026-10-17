"use client";

import React, { memo } from "react";
import { marked, type Tokens } from "marked";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

interface MarkdownProps {
  content: string;
  className?: string;
}

function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard error
    }
  };

  return (
    <div className="group relative my-3 overflow-hidden rounded-lg border bg-muted/60 text-foreground dark:bg-muted/30">
      <div className="flex items-center justify-between border-b bg-muted/80 px-3 py-1.5 text-[11px] font-mono text-muted-foreground">
        <span>{lang || "text"}</span>
        <Button
          variant="ghost"
          size="icon-sm"
          className="size-6 text-muted-foreground hover:text-foreground"
          onClick={handleCopy}
        >
          {copied ? <Check className="size-3 text-emerald-500" /> : <Copy className="size-3" />}
          <span className="sr-only">Copy code</span>
        </Button>
      </div>
      <pre className="overflow-x-auto p-3 text-xs leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInlineTokens(tokens?: Tokens.Generic[]): React.ReactNode {
  if (!tokens || tokens.length === 0) return null;

  return tokens.map((token, i) => {
    switch (token.type) {
      case "text":
        return token.text;
      case "strong":
        return (
          <strong key={i} className="font-semibold text-foreground">
            {renderInlineTokens(token.tokens)}
          </strong>
        );
      case "em":
        return <em key={i}>{renderInlineTokens(token.tokens)}</em>;
      case "codespan":
        return (
          <code
            key={i}
            className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium text-primary"
          >
            {token.text}
          </code>
        );
      case "link":
        return (
          <a
            key={i}
            href={token.href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary underline underline-offset-2 hover:text-primary/80"
          >
            {renderInlineTokens(token.tokens) || token.text}
          </a>
        );
      case "del":
        return <del key={i}>{renderInlineTokens(token.tokens)}</del>;
      default:
        return token.raw || null;
    }
  });
}

function renderBlockToken(token: Tokens.Generic, index: number): React.ReactNode {
  switch (token.type) {
    case "heading": {
      const headingTokens = (token as Tokens.Heading).tokens;
      const content = renderInlineTokens(headingTokens);
      const level = (token as Tokens.Heading).depth;

      switch (level) {
        case 1:
          return (
            <h1 key={index} className="mt-4 mb-2 text-base font-bold text-foreground">
              {content}
            </h1>
          );
        case 2:
          return (
            <h2 key={index} className="mt-3.5 mb-1.5 text-sm font-semibold text-foreground">
              {content}
            </h2>
          );
        case 3:
          return (
            <h3 key={index} className="mt-3 mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {content}
            </h3>
          );
        default:
          return (
            <h4 key={index} className="mt-2 mb-1 text-xs font-semibold text-foreground">
              {content}
            </h4>
          );
      }
    }

    case "paragraph": {
      const pTokens = (token as Tokens.Paragraph).tokens;
      return (
        <p key={index} className="my-1.5 leading-relaxed text-xs">
          {renderInlineTokens(pTokens)}
        </p>
      );
    }

    case "code": {
      const codeToken = token as Tokens.Code;
      return <CodeBlock key={index} code={codeToken.text} lang={codeToken.lang} />;
    }

    case "list": {
      const listToken = token as Tokens.List;
      const ListTag = listToken.ordered ? "ol" : "ul";
      const listClass = listToken.ordered
        ? "my-2 list-decimal pl-5 space-y-1 text-xs"
        : "my-2 list-disc pl-5 space-y-1 text-xs";

      return (
        <ListTag key={index} className={listClass}>
          {listToken.items.map((item, itemIdx) => (
            <li key={itemIdx} className="leading-relaxed">
              {item.tokens ? item.tokens.map((t, ti) => renderBlockToken(t, ti)) : item.text}
            </li>
          ))}
        </ListTag>
      );
    }

    case "blockquote": {
      const bqToken = token as Tokens.Blockquote;
      return (
        <blockquote
          key={index}
          className="my-2 border-l-2 border-primary/50 pl-3 italic text-muted-foreground text-xs"
        >
          {bqToken.tokens.map((t, ti) => renderBlockToken(t, ti))}
        </blockquote>
      );
    }

    case "table": {
      const tableToken = token as Tokens.Table;
      return (
        <div key={index} className="my-3 overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="border-b bg-muted/60 font-semibold text-muted-foreground">
              <tr>
                {tableToken.header.map((cell, cIdx) => (
                  <th key={cIdx} className="px-3 py-2">
                    {renderInlineTokens(cell.tokens)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {tableToken.rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-muted/30">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-2">
                      {renderInlineTokens(cell.tokens)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    case "hr":
      return <hr key={index} className="my-3 border-border" />;

    case "space":
      return null;

    default:
      return token.raw ? <span key={index}>{token.raw}</span> : null;
  }
}

export const Markdown = memo(function Markdown({ content, className }: MarkdownProps) {
  if (!content) return null;

  let tokens: ReturnType<typeof marked.lexer> | null = null;
  try {
    tokens = marked.lexer(content);
  } catch {
    tokens = null;
  }

  if (!tokens) {
    return <div className={`whitespace-pre-wrap ${className || ""}`}>{content}</div>;
  }

  return (
    <div className={className}>
      {tokens.map((token, i) => renderBlockToken(token, i))}
    </div>
  );
});
