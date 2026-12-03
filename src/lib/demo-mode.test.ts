import { modoDemoAtivo, mostrarDadosDeDemonstracao } from '@/lib/demo-mode';

describe('modoDemoAtivo', () => {
  test('só "true" liga o modo demonstração', () => {
    expect(modoDemoAtivo('true')).toBe(true);
    for (const valor of [undefined, '', 'false', 'TRUE', ' true', '1', 'sim']) {
      expect(modoDemoAtivo(valor)).toBe(false);
    }
  });
});

describe('mostrarDadosDeDemonstracao', () => {
  test('em desenvolvimento, sempre aparece', () => {
    expect(mostrarDadosDeDemonstracao(true, undefined)).toBe(true);
    expect(mostrarDadosDeDemonstracao(true, 'false')).toBe(true);
  });

  test('no app compilado, só com EXPO_PUBLIC_MODO_DEMO=true (APK preview)', () => {
    expect(mostrarDadosDeDemonstracao(false, 'true')).toBe(true);
    expect(mostrarDadosDeDemonstracao(false, undefined)).toBe(false);
  });
});
