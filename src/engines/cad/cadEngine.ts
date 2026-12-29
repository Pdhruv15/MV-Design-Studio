import type { CadBlock } from '../../model/cadLoads';
import type { ErasedParts } from '../../model/cadErased';

/** MV Design Studio has no CAD engine: only the drawing data types that the shared project model names. */

export interface CadLayer { name: string; rgb: number; on: boolean; count: number }

/** A text of the drawing; `o` is the model-space object it belongs to (its index, as `CadObject.id`).
 * `att` marks a block attribute (ATTRIB) and `inv` marks an invisible attribute, for ATTDISP filtering. */
export interface CadText { x: number; y: number; h: number; rot: number; s: string; layer: number; rgb: number; align: number; /** Width the text is fitted to (drawing units); 0 or absent: its natural width. */ w?: number; o?: number; att?: boolean; inv?: boolean }

export interface CadInfo {
  format: 'DWG' | 'DXF';
  units: number; // INSUNITS
  origin: [number, number];
  /** Drawing insertion base point ($INSBASE, 2D) from the file header; absent from engines built before BASE was added. */
  insbase?: [number, number];
  extents: [number, number, number, number];
  layers: CadLayer[];
  texts: CadText[];
  segments: number;
  snaps: number;
  truncated: boolean;
  /** Segments left out past the engine's limit (none from an engine older than v2.253). */
  dropped?: number;
  /** Dash patterns in drawing units (dash > 0, gap < 0, dot 0); the first is continuous (empty). */
  linetypes: number[][];
  /** Filled areas: solid hatches and 2D solids, or pattern hatches with their pattern lines (absolute drawing units). */
  fills: CadFill[];
  /** External references inside the drawing: block name, saved path, overlay or attach, and where model space inserts
   * them (drawing units; rotation in radians). Missing from an engine older than v2.046. */
  xrefs?: CadXref[];
}

export interface CadXref { name: string; path: string; overlay: boolean; unloaded: boolean; inserts: { x: number; y: number; sx: number; sy: number; rot: number }[] }

/** A filled area; its loops are ranges of drawn segments, each one closed boundary. */
export interface CadFill {
  layer: number;
  rgb: number;
  solid: boolean;
  loops: [number, number][];
  lines: { angle: number; base: [number, number]; offset: [number, number]; dashes: number[] }[];
}

/** One object of model space under a click: its kind, layer, handle, block and attributes, length / area (drawing
 * units), and the range of its drawn segments. */
export interface CadObject {
  id: number;
  kind: string;
  layer: number;
  handle: string;
  block?: string;
  attrs?: Record<string, string>;
  length?: number;
  area?: number;
  radius?: number;
  text?: string;
  vertices?: number;
  closed: boolean;
  seg_start: number;
  seg_end: number;
}

/** A viewport on a file's layout: its frame in paper-space units (lower left, size), and the model it shows: the view's
 * centre and height (drawing units). */
export interface FileViewport { x: number; y: number; w: number; h: number; cx: number; cy: number; vh: number; locked: boolean; on: boolean; /** Its outline when it is not its frame's rectangle: corners in fractions of the frame, across from its left and down from its top (a layout made here; src/model/viewportClip.ts). */ clip?: [number, number][] }

/** A paper-space layout of the drawing file (Layout1, A1 Lighting…), with what is drawn on its paper. */
export interface FileLayout {
  name: string;
  tab: number;
  /** The paper in mm as it lies (0 × 0: the file does not say). */
  paper: [number, number];
  /** The printer's unprintable edges in mm: left, bottom, right, top. */
  margins: [number, number, number, number];
  /** Where the layout's (0, 0) is, in mm from the paper's lower left corner. */
  at: [number, number];
  mm_per_unit: number;
  viewports: FileViewport[];
  /** Its paper space drawn: segments relative to `origin` (paper-space units), their colours, its texts. */
  origin: [number, number];
  segs: Float32Array;
  segColors: Uint32Array;
  segLayers: Uint16Array;
  texts: CadText[];
  layers: CadLayer[];
}

/** An open drawing. Segment coordinates are relative to `info.origin` (drawing units). */
export interface CadView {
  file: string;
  path?: string;
  /** The file as opened, for saving it again with the devices added. */
  bytes: Uint8Array;
  info: CadInfo;
  segs: Float32Array;
  segLayers: Uint16Array;
  segColors: Uint32Array;
  /** The dash pattern of each segment: an index into info.linetypes (0 continuous). */
  segLinetypes: Uint16Array;
  /** Where the engine runs: its own worker, or the page if a worker could not start. */
  engine: 'worker' | 'page';
  /** Nearest snap point within `r` of (x, y) (drawing units, absolute): [x, y, kind] or empty. Answered in the order
   * asked, and empty once the drawing is closed. */
  snap: (x: number, y: number, r: number, mask: number, layersOn: Uint8Array, from?: [number, number]) => Promise<Float64Array>;
  /** The object under (x, y) within `tol` (drawing units, absolute) on shown layers; null when none. `closedOnly`:
   * only objects with an area (as for AREA → Object). */
  pick: (x: number, y: number, tol: number, layersOn: Uint8Array, closedOnly?: boolean) => Promise<CadObject | null>;
  /** The objects inside (window) or touching (crossing) the rectangle with these corners (drawing units, absolute, any
   * order) on shown layers: not erased; a block insert is one object. At most 20 000 (then `truncated`). */
  pickWindow: (a: [number, number], b: [number, number], crossing: boolean, layersOn: Uint8Array) => Promise<{ objects: CadObject[]; truncated: boolean }>;
  /** The objects of the same kind and layer as one picked (and the same block name for a block) on shown layers: for
   * Select similar. At most 20 000 (then `truncated`). */
  pickLike: (kind: string, layer: number, block: string, layersOn: Uint8Array) => Promise<{ objects: CadObject[]; truncated: boolean }>;
  /** The file's own paper-space layouts, in tab order (none from an engine older than v2.093). */
  layouts: FileLayout[];
  /** Closed objects of model space (polylines, circles, hatches…), for rooms from outline layers. */
  outlines: () => CadObject[];
  /** Blocks inserted in model space with their attributes (fixtures with a CCT attribute: Loads from CAD). */
  blocks: () => (CadBlock & { layer: string; handle: string })[];
  /** Marks objects erased in the app (CROP), by handle, replacing the last list: they are no longer picked or snapped
   * to. Answers which objects (ids) and segment ranges the view leaves out (src/model/cadErased.ts). */
  erase: (handles: string[]) => Promise<ErasedParts>;
  /** Ends the drawing's engine and gives back its memory. What was read stays usable; `snap` and `pick` find nothing. */
  close: () => void;
}

/** A device written into the saved drawing: position (drawing units), radius, the letters inside and its label. */
export interface DeviceOut { layer: string; x: number; y: number; r: number; text: string; label: string }
