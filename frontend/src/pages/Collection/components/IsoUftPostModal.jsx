import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_MATCH_KEEP_BY_LANE } from "../../../lib/userPreferences.js";
import {
  buildIsoUftPostTree,
  buildShareUrl,
  DISCORD_MESSAGE_CHAR_LIMIT,
  formatIsoUftPostWithDiscordChunks,
  getDefaultExcludedIds,
} from "../utils/isoUftPost";

const PREFS_STORAGE_KEY = "isoUftPostPrefs";

function readStoredPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) {
      return { format: "shorthand", includeLink: true };
    }
    const parsed = JSON.parse(raw);
    return {
      format: parsed.format === "classic" ? "classic" : "shorthand",
      includeLink: parsed.includeLink !== false,
    };
  } catch {
    return { format: "shorthand", includeLink: true };
  }
}

function writeStoredPrefs(prefs) {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota / private-mode failures.
  }
}

function getAllDescendantIds(node) {
  const ids = [];
  if (node.children) {
    for (const child of node.children) {
      ids.push(child.id);
      ids.push(...getAllDescendantIds(child));
    }
  }
  return ids;
}

export function getNodeCheckState(node, excludedIds) {
  if (node.line && (!node.children || node.children.length === 0)) {
    return excludedIds.has(node.id) ? "unchecked" : "checked";
  }

  const descendantIds = getAllDescendantIds(node);
  if (descendantIds.length === 0) {
    return excludedIds.has(node.id) ? "unchecked" : "checked";
  }

  if (excludedIds.has(node.id)) {
    return "unchecked";
  }

  const excludedCount = descendantIds.filter((id) => excludedIds.has(id)).length;
  if (excludedCount === 0) {
    return "checked";
  }
  if (excludedCount === descendantIds.length) {
    return "unchecked";
  }
  return "indeterminate";
}

function getDefaultCollapsedIds(tree) {
  const collapsed = new Set();
  for (const modeNode of tree) {
    for (const sectionNode of modeNode.children ?? []) {
      collapsed.add(sectionNode.id);
    }
  }
  return collapsed;
}

function IndeterminateCheckbox({ id, checkState, label, onChange }) {
  const inputRef = useRef(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = checkState === "indeterminate";
    }
  }, [checkState]);

  return (
    <label className="collection-bulk-post-modal__tree-label">
      <input
        ref={inputRef}
        type="checkbox"
        id={id}
        checked={checkState === "checked"}
        onChange={onChange}
      />
      <span>{label}</span>
    </label>
  );
}

/** @type {import('react').FC<{
 *   node: object,
 *   excludedIds: Set<string>,
 *   collapsedIds: Set<string>,
 *   onToggle: (node: object) => void,
 *   onToggleCollapse: (nodeId: string) => void,
 *   depth?: number,
 * }>} */
const PostTreeNode = function PostTreeNode({
  node,
  excludedIds,
  collapsedIds,
  onToggle,
  onToggleCollapse,
  depth = 1,
}) {
  const checkState = getNodeCheckState(node, excludedIds);
  const hasChildren = node.children && node.children.length > 0;
  const isExpanded = hasChildren && !collapsedIds.has(node.id);

  return (
    <div className="collection-bulk-post-modal__tree-node">
      <div className="collection-bulk-post-modal__tree-row">
        {hasChildren ? (
          <button
            type="button"
            className="collection-bulk-post-modal__tree-toggle"
            aria-expanded={isExpanded}
            aria-label={`${isExpanded ? "Collapse" : "Expand"} ${node.label}`}
            onClick={() => onToggleCollapse(node.id)}
          >
            <span className="collection-bulk-post-modal__tree-chevron" aria-hidden="true" />
          </button>
        ) : (
          <span className="collection-bulk-post-modal__tree-toggle-spacer" aria-hidden="true" />
        )}
        <IndeterminateCheckbox
          id={`post-tree-${node.id}`}
          checkState={checkState}
          label={node.label}
          onChange={() => onToggle(node)}
        />
      </div>
      {hasChildren && isExpanded ? (
        <div className="collection-bulk-post-modal__tree-children">
          {node.children.map((child) => (
            <Fragment key={child.id}>
              <PostTreeNode
                node={child}
                excludedIds={excludedIds}
                collapsedIds={collapsedIds}
                onToggle={onToggle}
                onToggleCollapse={onToggleCollapse}
                depth={depth + 1}
              />
            </Fragment>
          ))}
        </div>
      ) : null}
    </div>
  );
};

async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
}

export default function IsoUftPostModal({
  isOpen,
  onClose,
  entries,
  onCopied,
  onCopyError,
  matchKeep = DEFAULT_MATCH_KEEP_BY_LANE,
  shareId = null,
  shareBusy = false,
  shareError = null,
  onEnablePublicShare,
  onRevokePublicShare,
  onRefreshPublicShare,
}) {
  const [excludedIds, setExcludedIds] = useState(() => new Set());
  const [collapsedIds, setCollapsedIds] = useState(() => new Set());
  const [format, setFormat] = useState(() => readStoredPrefs().format);
  const [includeLink, setIncludeLink] = useState(() => readStoredPrefs().includeLink);
  const [resolvedShareId, setResolvedShareId] = useState(shareId);
  const [copyWarning, setCopyWarning] = useState(null);
  const shareRefreshAttemptedRef = useRef(false);
  const shareToggleRef = useRef(false);
  const [shareToggleState, setShareToggleState] = useState("idle");

  const { tree, skippedEntries } = useMemo(
    () => buildIsoUftPostTree(entries ?? [], { matchKeep, format }),
    [entries, matchKeep, format],
  );

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      const prefs = readStoredPrefs();
      setFormat(prefs.format);
      setIncludeLink(prefs.includeLink);
      setExcludedIds(getDefaultExcludedIds());
      setCollapsedIds(getDefaultCollapsedIds(tree));
      shareRefreshAttemptedRef.current = false;
      setCopyWarning(null);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, tree]);

  useEffect(() => {
    setResolvedShareId(shareId);
    setCopyWarning(null);
    shareRefreshAttemptedRef.current = false;
  }, [shareId]);

  useEffect(() => {
    writeStoredPrefs({ format, includeLink });
  }, [format, includeLink]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const handleEsc = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, onClose]);

  const footerUrl = includeLink ? buildShareUrl({ shareId: resolvedShareId }) : null;

  const {
    text: previewText,
    chunks,
    exceedsLimit,
    hasOversizedChunk,
  } = useMemo(
    () =>
      formatIsoUftPostWithDiscordChunks(tree, excludedIds, {
        format,
        footerUrl,
      }),
    [tree, excludedIds, format, footerUrl],
  );

  const discordChunks = exceedsLimit ? chunks : [previewText];

  const handleToggleCollapse = (nodeId) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  };

  const handleToggle = (node) => {
    const state = getNodeCheckState(node, excludedIds);
    const idsToToggle = [node.id, ...getAllDescendantIds(node)];

    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (state === "checked" || state === "indeterminate") {
        for (const id of idsToToggle) {
          next.add(id);
        }
      } else {
        for (const id of idsToToggle) {
          next.delete(id);
        }
      }
      return next;
    });
  };

  const refreshPublicShareIfNeeded = async () => {
    if (!resolvedShareId || !onRefreshPublicShare || shareRefreshAttemptedRef.current) {
      return false;
    }
    shareRefreshAttemptedRef.current = true;
    try {
      await onRefreshPublicShare();
      return false;
    } catch (err) {
      console.error("Public share refresh failed; copying anyway", err);
      return true;
    }
  };

  const handleCopyChunk = async (chunkText, partIndex) => {
    if (!chunkText) {
      return;
    }

    let refreshFailed = false;
    if (partIndex === 1) {
      refreshFailed = await refreshPublicShareIfNeeded();
    }

    try {
      await copyTextToClipboard(chunkText);
      if (refreshFailed) {
        setCopyWarning("Copied, but the public link may be stale until you update it.");
      } else if (partIndex === 1) {
        setCopyWarning(null);
      }
      onCopied({
        skippedEntries,
        format,
        includeLink,
        discordPart: partIndex,
        discordPartCount: discordChunks.length,
      });
      const isLastPart = !exceedsLimit || partIndex === discordChunks.length;
      if (isLastPart && !refreshFailed) {
        onClose();
      }
    } catch (err) {
      console.error("Failed to copy ISO/UFT post", err);
      onCopyError();
    }
  };

  const handleShareToggle = async (event) => {
    if (shareBusy || shareToggleRef.current) {
      event.preventDefault();
      return;
    }
    shareToggleRef.current = true;
    setShareToggleState("toggling");
    try {
      if (event.target.checked) {
        const nextId = await onEnablePublicShare?.();
        if (nextId) {
          setResolvedShareId(nextId);
        }
      } else {
        await onRevokePublicShare?.();
        setResolvedShareId(null);
      }
    } catch {
      event.target.checked = !event.target.checked;
    } finally {
      shareToggleRef.current = false;
      setShareToggleState("idle");
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: full-screen modal backdrop; Escape closes via window listener
    // biome-ignore lint/a11y/useKeyWithClickEvents: dismiss is pointer-only; keyboard users use Escape
    <div
      className="collection-bulk-post-modal__backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      {/* biome-ignore lint/complexity/noUselessFragments: fragment isolates the next suppression from the dialog root */}
      <>
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: stops click bubbling to backdrop */}
        <div
          className="collection-bulk-post-modal"
          role="dialog"
          aria-modal="true"
          aria-label="ISO/UFT post preview"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="collection-bulk-post-modal__header">
            <h2>ISO/UFT post preview</h2>
            <p>
              Select sections to include, then copy the Discord-formatted post to your clipboard.
            </p>
          </div>

          <div className="collection-bulk-post-modal__options">
            <label className="collection-bulk-post-modal__option">
              <input
                type="checkbox"
                checked={includeLink}
                onChange={(event) => setIncludeLink(event.target.checked)}
              />
              <span>Include link to ShardStash</span>
            </label>
            <label className="collection-bulk-post-modal__option">
              <input
                type="checkbox"
                checked={Boolean(resolvedShareId)}
                onChange={handleShareToggle}
                disabled={shareBusy || shareToggleState === "toggling"}
              />
              <span>Share a public trade list link (/t/…)</span>
            </label>
            {shareError ? (
              <p className="collection-bulk-post-modal__share-error" role="alert">
                Could not update the public link. Try again.
              </p>
            ) : null}
            {copyWarning ? (
              <p className="collection-bulk-post-modal__share-error" role="status">
                {copyWarning}
              </p>
            ) : null}
            <fieldset className="collection-bulk-post-modal__format">
              <legend>Format</legend>
              <label className="collection-bulk-post-modal__option">
                <input
                  type="radio"
                  name="iso-uft-format"
                  value="shorthand"
                  checked={format === "shorthand"}
                  onChange={() => setFormat("shorthand")}
                />
                <span>Community shorthand</span>
              </label>
              <label className="collection-bulk-post-modal__option">
                <input
                  type="radio"
                  name="iso-uft-format"
                  value="classic"
                  checked={format === "classic"}
                  onChange={() => setFormat("classic")}
                />
                <span>Classic</span>
              </label>
            </fieldset>
          </div>

          <div className="collection-bulk-post-modal__body">
            <div className="collection-bulk-post-modal__tree-pane">
              <h3 className="collection-bulk-post-modal__pane-title">Include in post</h3>
              <div className="collection-bulk-post-modal__tree">
                {tree.map((modeNode) => (
                  <PostTreeNode
                    key={modeNode.id}
                    node={modeNode}
                    excludedIds={excludedIds}
                    collapsedIds={collapsedIds}
                    onToggle={handleToggle}
                    onToggleCollapse={handleToggleCollapse}
                  />
                ))}
              </div>
            </div>

            <div className="collection-bulk-post-modal__preview-pane">
              <h3 className="collection-bulk-post-modal__pane-title">Preview</h3>
              {exceedsLimit ? (
                <p className="collection-bulk-post-modal__discord-warning" role="status">
                  This post is longer than Discord&apos;s{" "}
                  {DISCORD_MESSAGE_CHAR_LIMIT.toLocaleString()}
                  -character limit. Copy each part below and paste them as separate messages (in
                  order).
                  {hasOversizedChunk
                    ? " At least one part is still over the limit on its own — trim that line or split it manually in Discord."
                    : null}
                </p>
              ) : null}
              {discordChunks.map((chunkText, index) => (
                <div
                  key={
                    exceedsLimit
                      ? `discord-chunk-part-${index + 1}-of-${discordChunks.length}`
                      : "discord-chunk-single"
                  }
                  className="collection-bulk-post-modal__chunk"
                >
                  {exceedsLimit ? (
                    <h4 className="collection-bulk-post-modal__chunk-title">
                      Part {index + 1} of {discordChunks.length}
                    </h4>
                  ) : null}
                  <pre className="collection-bulk-post-modal__preview">{chunkText}</pre>
                </div>
              ))}
            </div>
          </div>

          <div className="collection-bulk-post-modal__actions">
            {exceedsLimit ? (
              discordChunks.map((chunkText, index) => (
                <button
                  key={chunkText.split("\n")[0] ?? `discord-copy-${chunkText.length}`}
                  type="button"
                  className="collection-bulk-post-modal__button collection-bulk-post-modal__button--primary"
                  onClick={() => handleCopyChunk(chunkText, index + 1)}
                  disabled={!chunkText}
                >
                  Copy part {index + 1}
                </button>
              ))
            ) : (
              <button
                type="button"
                className="collection-bulk-post-modal__button collection-bulk-post-modal__button--primary"
                onClick={() => handleCopyChunk(previewText, 1)}
                disabled={!previewText}
              >
                Copy to clipboard
              </button>
            )}
            <button
              type="button"
              className="collection-bulk-post-modal__button collection-bulk-post-modal__button--secondary"
              onClick={onClose}
            >
              Cancel
            </button>
          </div>
        </div>
      </>
    </div>
  );
}
