import { useDialogFocus } from "../hooks/useDialogFocus";
import type { LocalOwnerChoice } from "../lib/localOwner";

type Props = {
  accountLabel: string;
  onChoose: (choice: LocalOwnerChoice) => void;
  onExportBackup: () => void;
  onSignOut: () => void;
};

/**
 * Shown when this device's roadmap belongs to a different account than
 * the one that just signed in. Sync stays paused until the user picks;
 * there is no silent merge and no dismiss-without-choosing (Escape is
 * disabled — signing out is the way out). Consequences are explicit.
 */
export default function AccountSwitchPrompt({ accountLabel, onChoose, onExportBackup, onSignOut }: Props) {
  const dialogRef = useDialogFocus<HTMLDivElement>(true, () => undefined, { closeOnEscape: false });
  return (
    <div className="modal-backdrop">
      <div
        className="modal account-switch-modal"
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="account-switch-title"
        aria-describedby="account-switch-desc"
      >
        <div className="modal-head">
          <h3 id="account-switch-title">This device has another account's roadmap</h3>
        </div>
        <p className="signin-intro" id="account-switch-desc">
          You signed in as {accountLabel}, but the roadmap saved on this device belongs to a
          different account. Nothing has been merged or uploaded yet. Choose what should happen —
          you can export a backup first if you are unsure.
        </p>
        <div className="account-switch-choices">
          <button type="button" className="secondary-btn account-switch-choice" onClick={() => onChoose("account")}>
            <b>Load my account data</b>
            <span>Replace this device's roadmap and progress with the data saved in {accountLabel}. The device copy is removed from this browser.</span>
          </button>
          <button type="button" className="secondary-btn account-switch-choice" onClick={() => onChoose("device")}>
            <b>Keep this device's data</b>
            <span>Keep the roadmap on this device and save it to {accountLabel}, replacing what that account had stored.</span>
          </button>
          <button type="button" className="secondary-btn account-switch-choice" onClick={() => onChoose("merge")}>
            <b>Merge both</b>
            <span>Combine device and account progress so completed work from both is kept. The newer roadmap profile wins.</span>
          </button>
        </div>
        <div className="modal-actions">
          <button type="button" className="secondary-btn" onClick={onExportBackup}>Export backup first</button>
          <button type="button" className="secondary-btn" onClick={onSignOut}>Sign out instead</button>
        </div>
      </div>
    </div>
  );
}
