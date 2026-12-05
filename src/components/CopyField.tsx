import { useEffect, useRef, useState } from 'react';

/** Read-only URL field with a Copy button. */
export default function CopyField({ id, label, value }: { id: string; label: string; value: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // Clipboard API unavailable (insecure origin / permissions): select the text so Ctrl+C works.
      inputRef.current?.select();
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="lbl">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          ref={inputRef}
          id={id}
          readOnly
          value={value}
          onFocus={(e) => e.currentTarget.select()}
          className="input min-w-0 flex-1 text-[13px]"
        />
        <button type="button" onClick={() => void copy()} className="btn-secondary btn-sm !min-h-[42px] min-w-[84px]">
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
}
