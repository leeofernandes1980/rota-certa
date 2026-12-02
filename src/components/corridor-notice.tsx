import { InfoHint } from '@/components/info-hint';
import { Notice } from '@/components/notice';
import type { CorredorCritico } from '@/constants/cidades';
import { avisoDeCorredores } from '@/lib/corredores';

export type CorridorNoticeProps = {
  corredores: readonly CorredorCritico[];
  /** Se o horário considerado está num pico. */
  emPico: boolean;
};

/** Corredores críticos no caminho: aviso em destaque no pico e menção discreta fora dele. */
export function CorridorNotice({ corredores, emPico }: CorridorNoticeProps) {
  const aviso = avisoDeCorredores(corredores, emPico);
  if (!aviso) return null;

  return emPico ? <Notice tone="info" icon="warning" message={aviso} /> : <InfoHint text={aviso} />;
}
