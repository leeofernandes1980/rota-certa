import { CommitTextField } from '@/components/commit-text-field';
import { formatDecimalBR, parseDecimalBR } from '@/lib/settings';

export type NumberFieldProps = {
  label: string;
  value: number;
  /** Texto antes do número (ex.: "R$"). */
  prefix?: string;
  /** Unidade depois do número (ex.: "km/l", "/km", "min"). */
  suffix?: string;
  /** Casas decimais exibidas e salvas. Sem valor: até 2 casas, sem zeros extras. */
  decimals?: number;
  /** Explicação curta abaixo do campo. */
  help?: string;
  /**
   * Chamado ao sair do campo com um número novo. Retorna a mensagem de erro, ou `null`
   * quando o valor foi aceito e salvo (aí o campo mostra "Salvo").
   */
  onCommit: (value: number) => Promise<string | null>;
};

/** Campo numérico em pt-BR (aceita vírgula), que salva ao perder o foco. */
export function NumberField({
  label,
  value,
  prefix,
  suffix,
  decimals,
  help,
  onCommit,
}: NumberFieldProps) {
  const formatOptions = { minDecimals: decimals ?? 0, maxDecimals: decimals ?? 2 };
  const factor = 10 ** formatOptions.maxDecimals;

  return (
    <CommitTextField
      label={label}
      value={value}
      format={(number) => formatDecimalBR(number, formatOptions)}
      parse={(text) => {
        const parsed = parseDecimalBR(text);
        return parsed === null ? null : Math.round(parsed * factor) / factor;
      }}
      invalidMessage="Informe um número válido."
      prefix={prefix}
      suffix={suffix}
      keyboardType="decimal-pad"
      placeholder="0"
      help={help}
      onCommit={onCommit}
    />
  );
}
