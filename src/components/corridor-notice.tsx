import { InfoHint } from '@/components/info-hint';
import { Notice } from '@/components/notice';
import type { CorredorCritico, SentidoViagem } from '@/constants/cidades';
import { avisoDeCorredores } from '@/lib/corredores';
import type { SituacaoPico } from '@/lib/transito';

export type CorridorNoticeProps = {
  corredores: readonly CorredorCritico[];
  situacao: SituacaoPico;
  /** Sentido do congestionamento no horário, para o aviso no contrafluxo. */
  sentidoCongestionado: SentidoViagem | null;
};

/** Corredores críticos no caminho: aviso em destaque no pico e menção discreta fora dele. */
export function CorridorNotice({
  corredores,
  situacao,
  sentidoCongestionado,
}: CorridorNoticeProps) {
  const aviso = avisoDeCorredores(corredores, situacao, sentidoCongestionado);
  if (!aviso) return null;

  return situacao === 'fora-do-pico' ? (
    <InfoHint text={aviso} />
  ) : (
    <Notice tone="info" icon="warning" message={aviso} />
  );
}
