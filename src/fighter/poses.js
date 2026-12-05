// Poses do corpo base de luta. Ângulos em radianos [x, y, z] por junta; `raiz` é deslocamento
// [x, y, z] do corpo todo. Personagem olha para +z; lado D (direito) fica em -x.
// Convenções: x negativo leva braço/perna para a frente; antebraço dobra com x negativo; canela
// dobra com x positivo; z negativo abre o braço direito para fora (z positivo abre o esquerdo).

export { BONE_IDS as JOINTS } from './rig.js';

export const POSES = {
  // em pé, braços soltos
  base: {
    raiz: [0, 0, 0],
    braco_D: [0, 0, -0.08], braco_E: [0, 0, 0.08],
    antebraco_D: [-0.12, 0, 0], antebraco_E: [-0.12, 0, 0],
  },
  // T: confere as juntas
  t: {
    raiz: [0, 0, 0],
    braco_D: [0, 0, -1.57], braco_E: [0, 0, 1.57],
  },
  // guarda de luta: perna esquerda na frente, quadril virado, punhos na altura do queixo
  guarda: {
    raiz: [0, -0.1, 0],
    quadril: [0, -0.5, 0],
    abdomen: [0.06, -0.05, 0],
    peito: [0.1, -0.1, 0],
    pescoco: [0, 0.25, 0],
    cabeca: [0.12, 0.3, 0],
    braco_E: [-1.2, 0, 0.18], antebraco_E: [-1.35, 0, 0], mao_E: [0.1, 0, 0],
    braco_D: [-0.7, 0, 0.35], antebraco_D: [-2.1, 0, 0], mao_D: [0.1, 0, 0],
    coxa_E: [-0.5, 0.45, 0.08], canela_E: [0.5, 0, 0], pe_E: [0, 0, 0],
    coxa_D: [0.35, 0.5, -0.12], canela_D: [0.45, 0, 0], pe_D: [-0.45, 0, 0],
  },
  // direto de direita: ombro direito vem à frente, braço esticado na linha do queixo
  soco: {
    raiz: [0, -0.1, 0.06],
    quadril: [0, 0.1, 0],
    abdomen: [0.08, 0.2, 0],
    peito: [0.12, 0.35, 0],
    pescoco: [0, -0.15, 0],
    cabeca: [0.05, -0.25, 0],
    braco_D: [-1.6, 0, 0.18], antebraco_D: [-0.04, 0, 0], mao_D: [0, 0, 0],
    braco_E: [-0.9, 0, 0.3], antebraco_E: [-2.0, 0, 0], mao_E: [0.1, 0, 0],
    coxa_E: [-0.6, 0.2, 0.1], canela_E: [0.6, 0, 0], pe_E: [0, 0, 0],
    coxa_D: [0.45, 0.3, -0.1], canela_D: [0.35, 0, 0], pe_D: [-0.6, 0, 0],
  },
  // chute alto de frente com a direita, tronco inclinado para trás
  chute: {
    raiz: [0, -0.02, -0.05],
    quadril: [0, 0.15, 0],
    abdomen: [-0.2, 0, 0],
    peito: [-0.15, 0, 0],
    cabeca: [0.28, 0, 0],
    coxa_D: [-1.95, 0, 0], canela_D: [0.08, 0, 0], pe_D: [0.35, 0, 0],
    coxa_E: [0.1, 0, 0.05], canela_E: [0.22, 0, 0], pe_E: [-0.1, 0, 0],
    braco_D: [0.5, 0, -0.6], antebraco_D: [-0.6, 0, 0],
    braco_E: [-0.8, 0, 0.45], antebraco_E: [-1.7, 0, 0],
  },
  // tomando golpe
  dor: {
    raiz: [0, -0.06, -0.1],
    abdomen: [-0.15, 0, 0],
    peito: [-0.25, 0.1, 0],
    cabeca: [-0.35, 0.2, 0.1],
    braco_D: [0.2, 0, -0.5], antebraco_D: [-0.6, 0, 0],
    braco_E: [0.1, 0, 0.6], antebraco_E: [-0.5, 0, 0],
    coxa_D: [0.2, 0, -0.08], canela_D: [0.3, 0, 0],
    coxa_E: [-0.35, 0, 0.08], canela_E: [0.4, 0, 0],
  },
  // vitória: punho para o alto
  vitoria: {
    raiz: [0, 0, 0],
    peito: [-0.1, 0, 0.05],
    cabeca: [-0.15, 0, 0],
    braco_D: [-0.3, 0, -2.75], antebraco_D: [-0.25, 0, 0], mao_D: [0, 0, 0],
    braco_E: [-0.4, 0, 0.3], antebraco_E: [-1.9, 0, 0],
    coxa_D: [0, 0, -0.18], coxa_E: [0, 0, 0.18],
  },
};

export const POSE_FACE = { base: 'neutro', t: 'neutro', guarda: 'neutro', soco: 'grito', chute: 'raiva', dor: 'dor', vitoria: 'grito' };
