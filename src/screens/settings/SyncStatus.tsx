import { useEvolu, useOwnerSyncStatus } from "../../db/schema";
import { useApp } from "../../ui/context";
import { syncState } from "../../ui/evoluDeps";
import { Icon } from "../../ui/components";
import { Sticker, type StickerName } from "../../ui/stickers";
import { formatTime } from "../../ui/text";

export const SyncStatus = () => {
  const { t } = useApp();
  const status = useOwnerSyncStatus(syncState);
  const label: Record<string, [StickerName, string, string]> = {
    Synced: ["ok", t("Synchronisiert", "Synced"), "ok"],
    Syncing: ["repeat", t("Synchronisiert …", "Syncing …"), "busy"],
    Disconnected: ["hourglass", t("Offline – Änderungen warten", "Offline – changes are queued"), "warn"],
    Error: ["warn", t("Sync-Fehler", "Sync error"), "error"],
    NoRelays: ["warn", t("Kein Sync", "No sync"), "warn"],
  };
  const [icon, text, cls] = label[status.type] ?? label.NoRelays!;
  return (
    <span className={`status-pill ${cls}`}>
      <Sticker name={icon} size={16} /> {text}
    </span>
  );
};

type Explained = { title: [string, string]; text: [string, string] };

/** What each sync error means for the user, and what they can do. */
const explanations: Record<string, Explained> = {
  DecryptWithXChaCha20Poly1305Error: {
    title: ["Eine Änderung ließ sich nicht entschlüsseln", "A change couldn’t be decrypted"],
    text: [
      "Auf dem Sync-Server liegt eine Änderung, die nicht mit deinem Schlüssel verschlüsselt ist oder beschädigt wurde. Sie wird übersprungen, alles andere synct weiter.",
      "The sync server holds a change that wasn’t encrypted with your key, or was damaged. It’s skipped; everything else keeps syncing.",
    ],
  },
  ProtocolInvalidDataError: {
    title: ["Eine Änderung ist unlesbar", "A change can’t be read"],
    text: [
      "Meist kommt sie von einem Gerät mit einer anderen App-Version. Sie wird übersprungen, alles andere synct weiter. Schließ die App auf allen Geräten und öffne sie neu, damit überall die neueste Version läuft.",
      "Usually it comes from a device on another app version. It’s skipped; everything else keeps syncing. Close and reopen the app on all devices so each runs the latest version.",
    ],
  },
  ProtocolTimestampMismatchError: {
    title: ["Eine Änderung passt nicht zu ihrem Zeitstempel", "A change doesn’t match its timestamp"],
    text: [
      "Sie wird übersprungen, alles andere synct weiter. Prüf, ob Datum und Uhrzeit auf deinen Geräten stimmen.",
      "It’s skipped; everything else keeps syncing. Check that date and time are right on your devices.",
    ],
  },
  ProtocolChangeTooLargeError: {
    title: ["Eine Änderung ist zu groß zum Senden", "A change is too large to send"],
    text: ["Sie bleibt auf diesem Gerät, alles andere synct weiter.", "It stays on this device; everything else keeps syncing."],
  },
  ProtocolQuotaError: {
    title: ["Speicher auf dem Sync-Server voll", "Sync server storage is full"],
    text: [
      "Der Server nimmt von diesem Gerät gerade nichts mehr an. Deine Daten bleiben auf dem Gerät. Versuch es später noch einmal.",
      "The server accepts nothing more from this device right now. Your data stays on the device. Try again later.",
    ],
  },
  ProtocolVersionError: {
    title: ["App und Sync-Server passen nicht zusammen", "App and sync server don’t match"],
    text: [
      "Die App braucht ein Update. Schließ sie ganz und öffne sie neu, dann lädt sie die neueste Version.",
      "The app needs an update. Close it completely and reopen it to load the latest version.",
    ],
  },
  ProtocolWriteKeyError: {
    title: ["Der Sync-Server lehnt dieses Gerät ab", "The sync server rejects this device"],
    text: [
      "Der Schreibschlüssel dieses Geräts passt nicht. Verbinde das Gerät neu mit deinem Code – vorher ein Backup herunterladen.",
      "This device’s write key doesn’t match. Connect the device again with your code – download a backup first.",
    ],
  },
  ProtocolWriteError: {
    title: ["Der Sync-Server konnte nicht speichern", "The sync server couldn’t store changes"],
    text: [
      "Meist ein vorübergehendes Problem des Servers. Versuch es später noch einmal.",
      "Usually a temporary server problem. Try again later.",
    ],
  },
  ProtocolSyncError: {
    title: ["Der Sync-Server meldet einen Fehler", "The sync server reports an error"],
    text: [
      "Meist ein vorübergehendes Problem des Servers. Versuch es später noch einmal.",
      "Usually a temporary server problem. Try again later.",
    ],
  },
  StorageQuotaError: {
    title: ["Kein Platz auf diesem Gerät", "No space on this device"],
    text: [
      "Empfangene Änderungen konnten nicht gespeichert werden. Mach Speicher auf dem Gerät frei und versuch es noch einmal.",
      "Received changes couldn’t be stored. Free up space on the device and try again.",
    ],
  },
};

const fallback: Explained = {
  title: ["Sync ist fehlgeschlagen", "Sync failed"],
  text: [
    "Deine Daten bleiben auf diesem Gerät. Versuch es noch einmal oder schließ die App ganz und öffne sie neu.",
    "Your data stays on this device. Try again, or close the app completely and reopen it.",
  ],
};

/** A short technical line to pass on: the error type and, if there is one, its message. */
const technical = (error: { readonly type: string; readonly error?: unknown }): string => {
  const inner = error.error as { type?: string; message?: string; error?: { message?: string } } | undefined;
  const detail = inner?.message ?? inner?.error?.message ?? inner?.type;
  return detail ? `${error.type}: ${detail}` : error.type;
};

/** Under the status pill when sync fails: what happened, what to do, and a retry. */
export const SyncErrorDetails = () => {
  const { t, lang } = useApp();
  const evolu = useEvolu();
  const status = useOwnerSyncStatus(syncState);
  if (status.type !== "Error") return null;
  const error = status.error as { readonly type: string; readonly error?: unknown; readonly at: number };
  const info = explanations[error.type] ?? fallback;
  const pick = (x: [string, string]) => t(x[0], x[1]);
  return (
    <div className="sync-error">
      <strong>{pick(info.title)}</strong>
      <p>{pick(info.text)}</p>
      <small className="sync-error-code">
        {t("Technisch", "Technical")}: {technical(error)} · {formatTime(error.at, lang)}
      </small>
      <button className="button small" onClick={() => evolu.requestSync(evolu.appOwner.id)}>
        <Icon name="sync" size={16} /> {t("Erneut versuchen", "Try again")}
      </button>
    </div>
  );
};
