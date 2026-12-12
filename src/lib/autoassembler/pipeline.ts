// Automatic assembly pipeline for AutoMind. Uses the ported Autoassembler modules in exactly the
// order the original Autoassembler App uses them (see Autoassembler src/App.tsx workspace import):
//   createMeshPiece -> layoutPiecesOnCanvas -> assembleCoherentAutoMindApp
//   -> reconcileSuggestedLayout -> buildSuggestedAppHtml (when screens exist) | standaloneHtml
import type { AssembledApp, MeshEdge, MeshPiece, SuggestedLayoutConfig } from '../../../autoassembler/src/types/automind.ts';
import {
  assembleCoherentAutoMindApp,
  createMeshPiece,
  layoutPiecesOnCanvas,
} from '../../../autoassembler/src/utils/meshAssembler.ts';
import { buildSuggestedAppHtml, reconcileSuggestedLayout } from '../../../autoassembler/src/utils/autoAssembler.ts';
import { guessMimeType } from '../../../autoassembler/src/utils/zipExtractor.ts';

export interface AssemblyInputFile {
  path: string;
  content: string;
}

export interface AutoAssemblyResult {
  appName: string;
  pieces: MeshPiece[];
  assembled: AssembledApp;
  layout: SuggestedLayoutConfig;
  html: string;
}

export function piecesFromFiles(files: AssemblyInputFile[], idPrefix = 'piece'): MeshPiece[] {
  return files.map((f, i) =>
    createMeshPiece(
      {
        id: `${idPrefix}-${i}`,
        name: f.path,
        mimeType: guessMimeType(f.path),
        size: f.content.length,
        source: 'local',
      },
      f.content,
      i
    )
  );
}

export function assemblePieces(
  appName: string,
  pieces: MeshPiece[],
  customEdges: MeshEdge[] = [],
  existingLayout: SuggestedLayoutConfig | null = null
): AutoAssemblyResult {
  const laidOut = layoutPiecesOnCanvas(pieces);
  const assembled = assembleCoherentAutoMindApp(appName, laidOut, customEdges);
  const layout = reconcileSuggestedLayout(existingLayout, laidOut, assembled.edges);
  const html = layout.navItems.some((n) => n.pieceId)
    ? buildSuggestedAppHtml(appName, layout, laidOut)
    : assembled.standaloneHtml;
  return { appName, pieces: laidOut, assembled, layout, html };
}

export function autoAssembleFiles(appName: string, files: AssemblyInputFile[]): AutoAssemblyResult {
  return assemblePieces(appName, piecesFromFiles(files));
}
