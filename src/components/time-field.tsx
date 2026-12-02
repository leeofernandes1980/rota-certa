import { CommitTextField } from '@/components/commit-text-field';
import { formatTimeHHMM, parseTimeHHMM } from '@/lib/settings';

export type TimeFieldProps = {
  label: string;
  /** Horário salvo, em "HH:MM". */
  value: string;
  /** Chamado ao sair do campo com um horário novo, já em "HH:MM". Retorna o erro ou `null`. */
  onCommit: (value: string) => Promise<string | null>;
};

/** Campo de horário "HH:MM" que salva ao perder o foco. Aceita "7:30", "730" e "7h30". */
export function TimeField({ label, value, onCommit }: TimeFieldProps) {
  return (
    <CommitTextField
      label={label}
      value={value}
      format={(time) => time}
      parse={(text) => {
        const minutes = parseTimeHHMM(text);
        return minutes === null ? null : formatTimeHHMM(minutes);
      }}
      invalidMessage="Use um horário como 07:30."
      // Só o iOS tem teclado numérico com ":"; no Android, "0730" também é aceito.
      keyboardType="numbers-and-punctuation"
      placeholder="HH:MM"
      onCommit={onCommit}
    />
  );
}
