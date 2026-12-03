/**
 * minesql/js/app.js — Lanzador standalone de MineSQL: Bastión DCL
 */
import { MineSqlController } from './controller.js';

const app = new MineSqlController({
  storageKey: 'minesql_bastion_dcl_standalone_v1',
  isStaff: true,
  playerName: 'Minero'
});

app.init();
