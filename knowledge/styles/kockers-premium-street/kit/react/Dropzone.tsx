import { useRef, useState, type ReactNode } from "react";
import { IconButton } from "./Button";
import { Icon } from "./Icon";

export interface DropzoneProps {
  onFiles: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  title?: ReactNode;
  hint?: ReactNode;
  preview?: string;
  onRemove?: () => void;
  error?: ReactNode;
}

export function Dropzone({ onFiles, accept = "image/*", multiple = false, title = "Перетащи фото сюда", hint = "или нажми, чтобы выбрать", preview, onRemove, error }: DropzoneProps) {
  const [over, setOver] = useState(false);
  const depth = useRef(0);
  const emit = (list: FileList | null) => {
    if (list && list.length) onFiles(Array.from(list));
  };
  const cls = ["t-dropzone", over ? "over" : "", preview ? "has" : "", error ? "err" : ""].filter(Boolean).join(" ");
  return (
    <div className="t-field-wrap">
      <label
        className={cls}
        onDragEnter={(e) => { e.preventDefault(); depth.current += 1; setOver(true); }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={() => { depth.current -= 1; if (depth.current <= 0) { depth.current = 0; setOver(false); } }}
        onDrop={(e) => { e.preventDefault(); depth.current = 0; setOver(false); emit(e.dataTransfer.files); }}
      >
        {preview ? (
          <>
            <img src={preview} alt="" />
            {onRemove ? <IconButton icon="trash" size="sm" label="Убрать фото" onClick={(e) => { e.preventDefault(); onRemove(); }} /> : null}
          </>
        ) : (
          <>
            <span className="circ"><Icon name="image" size={20} /></span>
            <b>{title}</b>
            <span>{hint}</span>
            <input type="file" accept={accept} multiple={multiple} onChange={(e) => { emit(e.target.files); e.target.value = ""; }} />
          </>
        )}
      </label>
      {error ? <span className="t-field-msg err">{error}</span> : null}
    </div>
  );
}
