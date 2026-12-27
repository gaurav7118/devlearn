import { X } from "lucide-react";
import { useDialogFocus } from "../hooks/useDialogFocus";
import SignInOptions, { type SignInOptionsProps } from "./SignInOptions";

type Props = SignInOptionsProps & { onClose: () => void };

/** Sign-in dialog with WorkspaceModal-grade keyboard behaviour. */
export default function SignInModal({ onClose, ...options }: Props) {
  const dialogRef = useDialogFocus<HTMLDivElement>(true, onClose);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal signin-modal"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="signin-title"
      >
        <div className="modal-head">
          <h3 id="signin-title">Sign in to sync</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close sign-in">
            <X size={17} />
          </button>
        </div>
        <p className="signin-intro">
          Your roadmap stays on this device until you sign in. Choose Google, GitHub, or an email
          magic link.
        </p>
        <SignInOptions {...options} />
      </div>
    </div>
  );
}
