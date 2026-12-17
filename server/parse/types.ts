import type { Profile } from '../../shared/contracts.js';
export type Link = Profile['contact']['links'][number];
export type GroupKind = 'project' | 'experience' | 'education' | 'certification' | 'achievement' | 'skills' | 'about';
export interface SourceLine {
  id: string;
  text: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  bold: boolean;
  links: Link[];
}
export interface SourceBlock { blockId: string; heading: string; lines: SourceLine[] }
export interface PdfWord { text: string; x: number; y: number; width: number; height: number; bold: boolean }
export interface PdfLink { url: string; left: number; right: number; top: number; bottom: number }
export interface PdfPage { width: number; height: number; words: PdfWord[]; links: PdfLink[] }
export interface PdfContent { pages: PdfPage[]; partial: boolean }
