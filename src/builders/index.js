// Mapa tipo → construtor. Cada construtor recebe (def, ctx) e devolve um Object3D.
import * as site from './site.js';
import * as forecourt from './forecourt.js';
import * as building from './building.js';
import * as furniture from './furniture.js';
import * as loja from './loja.js';
import { veiculo } from './vehicles.js';
import { frentista } from './people.js';
import { iluminacao } from './lighting.js';

export const BUILDERS = {
  ...site, ...forecourt, ...building, ...furniture, ...loja, veiculo, frentista, iluminacao,
};
