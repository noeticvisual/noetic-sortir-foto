import React, { useMemo, useState } from 'react';
import {
  FolderSync,
  FolderSearch,
  CheckCircle2,
  AlertCircle,
  Download,
  Copy,
  CheckCheck,
  HardDrive,
  Sparkles,
  FolderPlus,
  RefreshCw,
  Image as ImageIcon,
  FileCode2
} from 'lucide-react';
import { ProofingSession, PhotoItem } from '../types';

interface RawSyncPanelProps {
  session: ProofingSession;
  selectedPhotos: PhotoItem[];
}

type PullFileMode = 'both' | 'jpeg' | 'raw';

interface ScannedDiskEntry {
  key: string; // unique path inside selected root folder
  name: string;
  baseLower: string;
  extLower: string;
  size: number;
  isJpeg: boolean;
  isRaw: boolean;
  relativeFolder: string;
  handle: any; // FileSystemFileHandle
}

interface MatchedDisplayRow {
  rowKey: string;
  baseName: string;
  originalName: string;
  foundName?: string;
  foundExt?: string;
  relativeFolder?: string;
  fileSize?: string;
  fileKind?: 'JPEG' | 'RAW';
  status: 'matched' | 'missing' | 'copied';
  entry?: ScannedDiskEntry;
}

const JPEG_EXTS = ['.jpg', '.jpeg'];
const RAW_EXTS = ['.arw', '.cr2', '.cr3', '.nef', '.dng', '.raf', '.rw2', '.orf', '.pef', '.srw', '.raw', '.tif', '.tiff'];
const GENERATED_FOLDER_PREFIXES = ['RAW_PILIHAN_', 'JPEG_PILIHAN_', 'PILIHAN_RAW_JPEG_'];

function getBaseName(name: string): string {
  return name.replace(/\.[^/.]+$/, '').trim();
}

function getExtLower(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export const RawSyncPanel: React.FC<RawSyncPanelProps> = ({ session, selectedPhotos }) => {
  const [fileMode, setFileMode] = useState<PullFileMode>('both');
  const [isScanning, setIsScanning] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [copyProgress, setCopyProgress] = useState<{ current: number; total: number; currentFile: string } | null>(null);
  const [scanData, setScanData] = useState<{
    folderName: string;
    totalInFolder: number;
    entriesByBase: Map<string, ScannedDiskEntry[]>;
    dirHandle: any;
  } | null>(null);
  const [copiedKeys, setCopiedKeys] = useState<Set<string>>(new Set());
  const [scanError, setScanError] = useState<string | null>(null);
  const [copySuccessMessage, setCopySuccessMessage] = useState<string | null>(null);
  const [copiedQueryKey, setCopiedQueryKey] = useState<string | null>(null);

  const isFileSystemSupported = typeof window !== 'undefined' && 'showDirectoryPicker' in window;
  const sanitizedClientName = (session.clientName || 'KLIEN').replace(/[^a-zA-Z0-9_-]/g, '_').toUpperCase();

  const targetSubfolderName = useMemo(() => {
    if (fileMode === 'jpeg') return `JPEG_PILIHAN_${sanitizedClientName}`;
    if (fileMode === 'raw') return `RAW_PILIHAN_${sanitizedClientName}`;
    return `PILIHAN_RAW_JPEG_${sanitizedClientName}`;
  }, [fileMode, sanitizedClientName]);

  const modeLabel = fileMode === 'jpeg' ? 'JPEG' : fileMode === 'raw' ? 'RAW' : 'RAW & JPEG';

  const baseNames = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const p of selectedPhotos) {
      const b = getBaseName(p.name);
      const lower = b.toLowerCase();
      if (b && !seen.has(lower)) {
        seen.add(lower);
        list.push(b);
      }
    }
    return list;
  }, [selectedPhotos]);

  const activeExts = useMemo(() => {
    if (fileMode === 'jpeg') return JPEG_EXTS;
    if (fileMode === 'raw') return RAW_EXTS;
    return [...RAW_EXTS, ...JPEG_EXTS];
  }, [fileMode]);

  const matchesMode = (entry: ScannedDiskEntry, mode: PullFileMode): boolean => {
    if (mode === 'jpeg') return entry.isJpeg;
    if (mode === 'raw') return entry.isRaw;
    return entry.isJpeg || entry.isRaw;
  };

  // Dynamically derive matched/missing list whenever fileMode or copiedKeys changes
  const matchedRows = useMemo<MatchedDisplayRow[]>(() => {
    if (!scanData) return [];
    const rows: MatchedDisplayRow[] = [];

    for (const photo of selectedPhotos) {
      const base = getBaseName(photo.name);
      const baseLower = base.toLowerCase();
      const candidates = (scanData.entriesByBase.get(baseLower) || []).filter(entry =>
        matchesMode(entry, fileMode)
      );

      if (candidates.length === 0) {
        rows.push({
          rowKey: `missing:${photo.id}:${baseLower}`,
          baseName: base,
          originalName: photo.name,
          status: 'missing'
        });
      } else {
        for (const entry of candidates) {
          rows.push({
            rowKey: `${photo.id}:${entry.key}`,
            baseName: base,
            originalName: photo.name,
            foundName: entry.name,
            foundExt: entry.extLower.toUpperCase(),
            relativeFolder: entry.relativeFolder,
            fileSize: entry.size > 0 ? formatBytes(entry.size) : undefined,
            fileKind: entry.isJpeg ? 'JPEG' : 'RAW',
            status: copiedKeys.has(entry.key) ? 'copied' : 'matched',
            entry
          });
        }
      }
    }

    return rows;
  }, [scanData, selectedPhotos, fileMode, copiedKeys]);

  const summaryStats = useMemo(() => {
    if (!scanData) {
      return { matchedFiles: 0, matchedPhotos: 0, missingPhotos: 0, jpegCount: 0, rawCount: 0 };
    }
    const foundRows = matchedRows.filter(r => r.entry);
    const matchedBaseSet = new Set(foundRows.map(r => r.baseName.toLowerCase()));
    const jpegCount = foundRows.filter(r => r.fileKind === 'JPEG').length;
    const rawCount = foundRows.filter(r => r.fileKind === 'RAW').length;
    const uniqueMatchedPhotos = selectedPhotos.filter(p => matchedBaseSet.has(getBaseName(p.name).toLowerCase())).length;
    return {
      matchedFiles: foundRows.length,
      matchedPhotos: uniqueMatchedPhotos,
      missingPhotos: Math.max(0, selectedPhotos.length - uniqueMatchedPhotos),
      jpegCount,
      rawCount
    };
  }, [scanData, matchedRows, selectedPhotos]);

  // Scan selected folder and up to 2 subfolder levels (supports folders split into RAW/ and JPG/)
  const scanDirectoryRecursive = async (
    dirHandle: any,
    relPrefix: string,
    depth: number,
    entriesByBase: Map<string, ScannedDiskEntry[]>,
    counter: { total: number }
  ) => {
    for await (const entry of dirHandle.values()) {
      if (entry.kind === 'directory') {
        if (depth >= 2) continue;
        const dirUpper = String(entry.name || '').toUpperCase();
        if (GENERATED_FOLDER_PREFIXES.some(prefix => dirUpper.startsWith(prefix))) continue;
        const nextPrefix = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
        try {
          await scanDirectoryRecursive(entry, nextPrefix, depth + 1, entriesByBase, counter);
        } catch {
          // Skip unreadable subdirectory
        }
      } else if (entry.kind === 'file') {
        counter.total += 1;
        const fileName = String(entry.name || '');
        const extLower = getExtLower(fileName);
        const isJpeg = JPEG_EXTS.includes(extLower);
        const isRaw = RAW_EXTS.includes(extLower);
        if (!isJpeg && !isRaw) continue;

        const baseLower = getBaseName(fileName).toLowerCase();
        let size = 0;
        try {
          const f = await entry.getFile();
          size = f.size || 0;
        } catch {
          size = 0;
        }

        const key = relPrefix ? `${relPrefix}/${fileName}` : fileName;
        const list = entriesByBase.get(baseLower) || [];
        list.push({
          key,
          name: fileName,
          baseLower,
          extLower,
          size,
          isJpeg,
          isRaw,
          relativeFolder: relPrefix,
          handle: entry
        });
        entriesByBase.set(baseLower, list);
      }
    }
  };

  const handleScanLocalFolder = async () => {
    setScanError(null);
    setCopySuccessMessage(null);

    if (!isFileSystemSupported) {
      setScanError('Browser ini belum mendukung akses folder langsung. Gunakan Google Chrome, Microsoft Edge, atau unduh Script Otomatis di bawah.');
      return;
    }

    if (selectedPhotos.length === 0) {
      setScanError('Belum ada foto yang dipilih oleh klien untuk disinkronkan.');
      return;
    }

    try {
      setIsScanning(true);
      const dirHandle = await (window as any).showDirectoryPicker({
        id: 'noetic-photo-folder-picker',
        mode: 'readwrite',
        startIn: 'pictures'
      });

      const entriesByBase = new Map<string, ScannedDiskEntry[]>();
      const counter = { total: 0 };
      await scanDirectoryRecursive(dirHandle, '', 0, entriesByBase, counter);

      setCopiedKeys(new Set());
      setScanData({
        folderName: dirHandle.name,
        totalInFolder: counter.total,
        entriesByBase,
        dirHandle
      });
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      console.error('Scan folder error:', err);
      setScanError(err?.message || 'Gagal membaca folder di perangkat.');
    } finally {
      setIsScanning(false);
    }
  };

  // Deduplicated matched entries for copying
  const handleCopyFiles = async () => {
    if (!scanData || !scanData.dirHandle) return;
    setScanError(null);
    setCopySuccessMessage(null);

    const uniqueEntriesMap = new Map<string, ScannedDiskEntry>();
    for (const row of matchedRows) {
      if (row.entry) {
        uniqueEntriesMap.set(row.entry.key, row.entry);
      }
    }
    const entriesToCopy = Array.from(uniqueEntriesMap.values());

    if (entriesToCopy.length === 0) {
      setScanError(`Tidak ada file ${modeLabel} yang cocok untuk disalin.`);
      return;
    }

    try {
      setIsCopying(true);
      const targetDirHandle = await scanData.dirHandle.getDirectoryHandle(targetSubfolderName, { create: true });

      const newCopied = new Set(copiedKeys);
      let completed = 0;
      let succeeded = 0;

      for (const entry of entriesToCopy) {
        setCopyProgress({
          current: completed + 1,
          total: entriesToCopy.length,
          currentFile: entry.name
        });

        try {
          const sourceFile = await entry.handle.getFile();
          const destFileHandle = await targetDirHandle.getFileHandle(sourceFile.name, { create: true });
          const writable = await destFileHandle.createWritable();
          await writable.write(sourceFile);
          await writable.close();
          newCopied.add(entry.key);
          succeeded += 1;
        } catch (copyErr) {
          console.error(`Gagal menyalin ${entry.name}:`, copyErr);
        }

        completed += 1;
      }

      setCopiedKeys(newCopied);
      if (succeeded === 0) {
        setScanError('Gagal menyalin file ke subfolder tujuan. Pastikan izin folder diizinkan.');
      } else {
        setCopySuccessMessage(
          `Berhasil menyalin ${succeeded} file ${modeLabel} ke subfolder "${targetSubfolderName}". Buka folder tersebut lalu tarik langsung ke Adobe Lightroom Classic atau Photoshop.`
        );
      }
    } catch (err: any) {
      console.error('Copy files error:', err);
      setScanError(err?.message || 'Gagal menyalin file ke subfolder tujuan.');
    } finally {
      setIsCopying(false);
      setCopyProgress(null);
    }
  };

  const handleCopyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedQueryKey(key);
    setTimeout(() => setCopiedQueryKey(null), 2000);
  };

  const lightroomQuery = baseNames.join(' ');
  const windowsExplorerQuery = useMemo(() => {
    if (baseNames.length === 0) return '';
    const nameExpr = baseNames.map(name => `"${name}"`).join(' OR ');
    const extExpr = activeExts.map(ext => `ext:${ext}`).join(' OR ');
    return `(${nameExpr}) AND (${extExpr})`;
  }, [baseNames, activeExts]);

  const handleDownloadWindowsBat = () => {
    const extList = activeExts.join(' ');
    const labelUpper = modeLabel.toUpperCase();

    let batContent = `@echo off\r\n`;
    batContent += `chcp 65001 >nul\r\n`;
    batContent += `title Tarik ${labelUpper} - ${session.clientName}\r\n`;
    batContent += `echo ====================================================\r\n`;
    batContent += `echo  PENARIKAN FILE ${labelUpper} PILIHAN KLIEN\r\n`;
    batContent += `echo  Klien : ${session.clientName} (${session.title})\r\n`;
    batContent += `echo  Total : ${selectedPhotos.length} Foto Pilihan\r\n`;
    batContent += `echo  Format: ${extList}\r\n`;
    batContent += `echo ====================================================\r\n`;
    batContent += `echo.\r\n`;
    batContent += `set "TARGET=%~dp0${targetSubfolderName}"\r\n`;
    batContent += `mkdir "%TARGET%" 2>nul\r\n`;
    batContent += `echo Menyalin file ${labelUpper} ke: "%TARGET%"\r\n`;
    batContent += `echo.\r\n`;

    for (const base of baseNames) {
      const safeBase = base.replace(/["%^&|<>]/g, '');
      for (const ext of activeExts) {
        batContent += `for /r %%F in ("${safeBase}${ext}") do (\r\n`;
        batContent += `    echo "%%~dpF" | findstr /i /c:"\\${targetSubfolderName}\\" >nul || (\r\n`;
        batContent += `        echo Menyalin: %%~nxF\r\n`;
        batContent += `        copy /y "%%F" "%TARGET%\\" >nul\r\n`;
        batContent += `    )\r\n`;
        batContent += `)\r\n`;
      }
    }

    batContent += `echo.\r\n`;
    batContent += `echo ====================================================\r\n`;
    batContent += `echo  SELESAI! File ${labelUpper} terkumpul di:\r\n`;
    batContent += `echo  "%TARGET%"\r\n`;
    batContent += `echo  Drag folder ini ke Adobe Lightroom Classic / Photoshop.\r\n`;
    batContent += `echo ====================================================\r\n`;
    batContent += `pause\r\n`;

    const blob = new Blob([batContent], { type: 'application/x-bat;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `TARIK_${fileMode.toUpperCase()}_${sanitizedClientName}.bat`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadMacShell = () => {
    const labelUpper = modeLabel.toUpperCase();
    const findNameClauses = activeExts.map(ext => `-iname "__BASE__${ext}"`).join(' -o ');

    let shContent = `#!/bin/bash\n`;
    shContent += `echo "===================================================="\n`;
    shContent += `echo " PENARIKAN FILE ${labelUpper} PILIHAN KLIEN (MAC)"\n`;
    shContent += `echo " Klien : ${session.clientName}"\n`;
    shContent += `echo " Total : ${selectedPhotos.length} Foto Pilihan"\n`;
    shContent += `echo " Format: ${activeExts.join(' ')}"\n`;
    shContent += `echo "===================================================="\n\n`;
    shContent += `TARGET_DIR="./${targetSubfolderName}"\n`;
    shContent += `mkdir -p "$TARGET_DIR"\n`;
    shContent += `echo "Folder tujuan siap: $TARGET_DIR"\n\n`;

    for (const base of baseNames) {
      const safeBase = base.replace(/["$`\\]/g, '');
      const expr = findNameClauses.replace(/__BASE__/g, safeBase);
      shContent += `find . -maxdepth 3 -type f \\( ${expr} \\) ! -path "*/${targetSubfolderName}/*" -exec cp -v {} "$TARGET_DIR/" \\;\n`;
    }

    shContent += `\necho "===================================================="\n`;
    shContent += `echo "SELESAI! File ${labelUpper} sudah ada di: $TARGET_DIR"\n`;
    shContent += `echo "Import folder ini ke Adobe Lightroom Classic / Photoshop."\n`;
    shContent += `echo "===================================================="\n`;

    const blob = new Blob([shContent], { type: 'application/x-sh;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tarik_${fileMode}_${sanitizedClientName.toLowerCase()}.sh`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Intro & Mode Selector */}
      <div className="p-4 rounded-xl bg-[#08080A] border border-[#C5A059]/25 space-y-3.5">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#C5A059]/10 border border-[#C5A059]/30 text-[#C5A059] flex items-center justify-center shrink-0 mt-0.5">
            <FolderSync className="w-4 h-4" />
          </div>
          <div className="space-y-1 min-w-0">
            <h3 className="text-sm font-serif font-bold text-white tracking-wide">
              Tarik File RAW & JPEG dari Folder ke Lightroom
            </h3>
            <p className="text-xs text-neutral-400 leading-relaxed">
              Cocokkan <strong className="text-[#C5A059] font-mono tabular-nums">{selectedPhotos.length} foto</strong> pilihan klien dengan file asli (RAW, JPEG, atau keduanya) di folder harddisk untuk langsung ditarik ke <strong>Lightroom Classic</strong> atau <strong>Photoshop</strong>.
            </p>
          </div>
        </div>

        {/* File Type Selector */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setFileMode('both');
              setCopySuccessMessage(null);
            }}
            className={`p-2.5 rounded-lg border text-left transition-studio ${
              fileMode === 'both'
                ? 'bg-[#C5A059]/12 border-[#C5A059] text-white'
                : 'bg-[#111114] border-white/[0.08] text-neutral-400 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-1.5 text-[11px] font-semibold">
              <FolderSync className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />
              <span className="truncate">RAW + JPEG</span>
            </span>
            <span className="text-[10px] text-neutral-400 block mt-0.5 truncate">Tarik keduanya</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFileMode('jpeg');
              setCopySuccessMessage(null);
            }}
            className={`p-2.5 rounded-lg border text-left transition-studio ${
              fileMode === 'jpeg'
                ? 'bg-[#C5A059]/12 border-[#C5A059] text-white'
                : 'bg-[#111114] border-white/[0.08] text-neutral-400 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-1.5 text-[11px] font-semibold">
              <ImageIcon className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />
              <span className="truncate">Khusus JPEG</span>
            </span>
            <span className="text-[10px] text-neutral-400 block mt-0.5 truncate">.JPG / .JPEG</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFileMode('raw');
              setCopySuccessMessage(null);
            }}
            className={`p-2.5 rounded-lg border text-left transition-studio ${
              fileMode === 'raw'
                ? 'bg-[#C5A059]/12 border-[#C5A059] text-white'
                : 'bg-[#111114] border-white/[0.08] text-neutral-400 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-1.5 text-[11px] font-semibold">
              <FileCode2 className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />
              <span className="truncate">Khusus RAW</span>
            </span>
            <span className="text-[10px] text-neutral-400 block mt-0.5 truncate">.ARW .CR3 .NEF</span>
          </button>
        </div>
      </div>

      {/* METODE 1: Direct Folder Picker */}
      <div className="p-4 rounded-xl bg-[#08080A] border border-white/[0.08] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#C5A059]/10 text-[#C5A059] flex items-center justify-center text-xs font-bold border border-[#C5A059]/20 shrink-0 font-mono">
              1
            </div>
            <div>
              <h4 className="text-xs font-serif font-bold text-white uppercase tracking-wider">
                Pindai Folder {modeLabel} di Laptop (Otomatis)
              </h4>
              <p className="text-[11px] text-neutral-400">
                Mendukung folder induk yang berisi subfolder RAW dan JPEG sekaligus
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleScanLocalFolder}
            disabled={isScanning || isCopying || selectedPhotos.length === 0}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-2 transition-studio whitespace-nowrap shrink-0 ${
              isScanning
                ? 'bg-white/[0.05] text-neutral-400 cursor-wait'
                : 'bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A] font-semibold'
            }`}
          >
            {isScanning ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Memindai Folder...</span>
              </>
            ) : (
              <>
                <FolderSearch className="w-3.5 h-3.5" />
                <span>Pilih Folder Foto</span>
              </>
            )}
          </button>
        </div>

        {scanError && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{scanError}</span>
          </div>
        )}

        {scanData && (
          <div className="space-y-3 pt-1">
            {/* Summary Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-lg bg-[#111114] border border-white/[0.06]">
              <div className="min-w-0">
                <span className="text-[10px] text-neutral-400 uppercase block font-semibold">Folder Terpilih</span>
                <span className="text-xs font-mono font-medium text-white truncate block mt-0.5">
                  {scanData.folderName}
                </span>
                <span className="text-[10px] text-neutral-500 font-mono tabular-nums">
                  {scanData.totalInFolder} file dipindai
                </span>
              </div>
              <div className="border-t sm:border-t-0 sm:border-x border-white/[0.06] pt-2 sm:pt-0 sm:px-2.5">
                <span className="text-[10px] text-neutral-400 uppercase block font-semibold">Cocok ({modeLabel})</span>
                <span className="text-xs font-bold text-[#C5A059] block mt-0.5 font-mono tabular-nums">
                  {summaryStats.matchedFiles} file ({summaryStats.matchedPhotos}/{selectedPhotos.length} foto)
                </span>
                <span className="text-[10px] text-neutral-400 font-mono tabular-nums">
                  {summaryStats.jpegCount} JPEG · {summaryStats.rawCount} RAW
                </span>
              </div>
              <div className="border-t sm:border-t-0 border-white/[0.06] pt-2 sm:pt-0">
                <span className="text-[10px] text-neutral-400 uppercase block font-semibold">Status Pengecekan</span>
                <span className={`text-xs font-medium block mt-0.5 ${summaryStats.missingPhotos === 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {summaryStats.missingPhotos === 0
                    ? 'Semua foto ditemukan'
                    : `${summaryStats.missingPhotos} foto belum ada`}
                </span>
              </div>
            </div>

            {isCopying && copyProgress && (
              <div className="p-3 rounded-lg bg-[#111114] border border-[#C5A059]/30 space-y-2">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="text-[#C5A059] font-medium flex items-center gap-1.5 min-w-0">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span className="truncate">Menyalin: <span className="text-white font-mono">{copyProgress.currentFile}</span></span>
                  </span>
                  <span className="font-mono tabular-nums text-neutral-400 shrink-0">
                    {copyProgress.current}/{copyProgress.total} ({Math.round((copyProgress.current / copyProgress.total) * 100)}%)
                  </span>
                </div>
                <div className="w-full h-1.5 bg-white/[0.08] rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-[#C5A059] transition-all duration-150"
                    style={{ width: `${(copyProgress.current / copyProgress.total) * 100}%` }}
                  />
                </div>
              </div>
            )}

            {copySuccessMessage && (
              <div className="p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-medium text-emerald-200">{copySuccessMessage}</p>
                  <p className="text-[11px] text-emerald-300/80">
                    Di Lightroom Classic, klik <strong>Import</strong> lalu pilih folder baru tersebut (atau drag foldernya ke katalog).
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
              <span className="text-[11px] text-neutral-400 break-all">
                Folder tujuan: <code className="text-[#C5A059] font-mono">{targetSubfolderName}</code>
              </span>

              <button
                type="button"
                onClick={handleCopyFiles}
                disabled={isCopying || summaryStats.matchedFiles === 0}
                className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-studio whitespace-nowrap shrink-0 ${
                  isCopying || summaryStats.matchedFiles === 0
                    ? 'bg-white/[0.05] text-neutral-500 cursor-not-allowed'
                    : 'bg-[#C5A059] hover:bg-[#D4AF37] text-[#08080A]'
                }`}
              >
                <FolderPlus className="w-4 h-4" />
                <span>Salin {summaryStats.matchedFiles} File {modeLabel}</span>
              </button>
            </div>

            {/* Matched File List */}
            <div className="rounded-lg bg-[#111114] border border-white/[0.06] overflow-hidden">
              <div className="px-3 py-2 bg-white/[0.02] border-b border-white/[0.06] flex items-center justify-between text-[11px] text-neutral-400">
                <span>Hasil Pencocokan ({matchedRows.length} baris)</span>
                <span>Format</span>
              </div>
              <div className="max-h-44 overflow-y-auto divide-y divide-white/[0.04] text-xs font-mono">
                {matchedRows.map(item => (
                  <div key={item.rowKey} className="px-3 py-1.5 flex items-center justify-between gap-2 hover:bg-white/[0.02]">
                    <div className="flex items-center gap-2 min-w-0">
                      {item.status === 'copied' ? (
                        <CheckCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : item.status === 'matched' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <span className={`block truncate ${item.status === 'missing' ? 'text-neutral-500 line-through' : 'text-neutral-200'}`}>
                          {item.foundName || item.originalName}
                        </span>
                        {item.relativeFolder && (
                          <span className="text-[10px] text-neutral-500 block truncate">
                            /{item.relativeFolder}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {item.fileSize && (
                        <span className="text-[10px] text-neutral-400 tabular-nums">{item.fileSize}</span>
                      )}
                      {item.foundExt ? (
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                          item.fileKind === 'JPEG'
                            ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                            : 'bg-[#C5A059]/10 text-[#C5A059] border-[#C5A059]/20'
                        }`}>
                          {item.foundExt}
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-white/[0.04] text-neutral-500">
                          Kosong
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* METODE 2: Filter Lightroom & Explorer */}
      <div className="p-4 rounded-xl bg-[#08080A] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#C5A059]/10 text-[#C5A059] flex items-center justify-center text-xs font-bold border border-[#C5A059]/20 shrink-0 font-mono">
            2
          </div>
          <div>
            <h4 className="text-xs font-serif font-bold text-white uppercase tracking-wider">
              Filter Instan Lightroom & File Explorer
            </h4>
            <p className="text-[11px] text-neutral-400">
              Tempel langsung di kotak filter Adobe Lightroom Classic atau kolom Search Explorer
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="p-3 rounded-lg bg-[#111114] border border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-neutral-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#C5A059]" />
                Lightroom Classic Filter
              </span>
              <button
                type="button"
                onClick={() => handleCopyText('lr', lightroomQuery)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-studio shrink-0 ${
                  copiedQueryKey === 'lr'
                    ? 'bg-[#C5A059] text-[#08080A] font-semibold'
                    : 'bg-white/[0.06] hover:bg-white/[0.1] text-white border border-white/[0.08]'
                }`}
              >
                {copiedQueryKey === 'lr' ? <CheckCheck className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedQueryKey === 'lr' ? 'Tersalin' : 'Salin'}</span>
              </button>
            </div>
            <textarea
              readOnly
              value={lightroomQuery || 'Belum ada foto dipilih.'}
              rows={2}
              className="w-full bg-[#08080A] border border-white/[0.06] rounded-lg p-2 text-[11px] font-mono text-[#C5A059] focus:outline-none resize-none select-all"
            />
            <p className="text-[10px] text-neutral-500">
              Tekan <strong>\</strong> di Lightroom &gt; <em>Text</em> &gt; <em>Filename Contains Any</em> &gt; Paste.
            </p>
          </div>

          <div className="p-3 rounded-lg bg-[#111114] border border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-neutral-300 flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-[#C5A059]" />
                Windows Explorer ({modeLabel})
              </span>
              <button
                type="button"
                onClick={() => handleCopyText('explorer', windowsExplorerQuery)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-studio shrink-0 ${
                  copiedQueryKey === 'explorer'
                    ? 'bg-[#C5A059] text-[#08080A] font-semibold'
                    : 'bg-white/[0.06] hover:bg-white/[0.1] text-white border border-white/[0.08]'
                }`}
              >
                {copiedQueryKey === 'explorer' ? <CheckCheck className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedQueryKey === 'explorer' ? 'Tersalin' : 'Salin'}</span>
              </button>
            </div>
            <textarea
              readOnly
              value={windowsExplorerQuery || 'Belum ada foto dipilih.'}
              rows={2}
              className="w-full bg-[#08080A] border border-white/[0.06] rounded-lg p-2 text-[11px] font-mono text-neutral-300 focus:outline-none resize-none select-all"
            />
            <p className="text-[10px] text-neutral-500">
              Paste di kolom Search folder &gt; <em>Ctrl+A</em> &gt; drag langsung ke Lightroom / Photoshop.
            </p>
          </div>
        </div>
      </div>

      {/* METODE 3: Script 1-Klik */}
      <div className="p-4 rounded-xl bg-[#08080A] border border-white/[0.08] space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#C5A059]/10 text-[#C5A059] flex items-center justify-center text-xs font-bold border border-[#C5A059]/20 shrink-0 font-mono">
            3
          </div>
          <div>
            <h4 className="text-xs font-serif font-bold text-white uppercase tracking-wider">
              Script Otomatis 1-Klik (.bat / .sh)
            </h4>
            <p className="text-[11px] text-neutral-400">
              Letakkan di dalam folder foto (bisa mencakup subfolder), jalankan 2x untuk mengumpulkan file <strong>{modeLabel}</strong> ke <code className="font-mono text-[#C5A059]">{targetSubfolderName}</code>.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={handleDownloadWindowsBat}
            disabled={selectedPhotos.length === 0}
            className="p-3 rounded-lg bg-[#111114] hover:bg-white/[0.04] disabled:opacity-50 border border-white/[0.08] hover:border-[#C5A059]/40 text-left transition-studio flex items-center justify-between gap-2 group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#C5A059]/10 border border-[#C5A059]/20 text-[#C5A059] flex items-center justify-center font-bold font-mono text-[11px] shrink-0">
                BAT
              </div>
              <div className="min-w-0">
                <span className="text-xs font-medium text-white block group-hover:text-[#C5A059] transition-studio truncate">
                  Script Windows ({modeLabel})
                </span>
                <span className="text-[10px] text-neutral-400 block truncate">
                  Windows 10 & 11
                </span>
              </div>
            </div>
            <Download className="w-4 h-4 text-neutral-500 group-hover:text-[#C5A059] transition-studio shrink-0" />
          </button>

          <button
            type="button"
            onClick={handleDownloadMacShell}
            disabled={selectedPhotos.length === 0}
            className="p-3 rounded-lg bg-[#111114] hover:bg-white/[0.04] disabled:opacity-50 border border-white/[0.08] hover:border-[#C5A059]/40 text-left transition-studio flex items-center justify-between gap-2 group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-white/[0.06] border border-white/[0.1] text-neutral-300 flex items-center justify-center font-bold font-mono text-[11px] shrink-0">
                SH
              </div>
              <div className="min-w-0">
                <span className="text-xs font-medium text-white block group-hover:text-[#C5A059] transition-studio truncate">
                  Script Mac / Linux ({modeLabel})
                </span>
                <span className="text-[10px] text-neutral-400 block truncate">
                  MacBook & iMac
                </span>
              </div>
            </div>
            <Download className="w-4 h-4 text-neutral-500 group-hover:text-[#C5A059] transition-studio shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
};
