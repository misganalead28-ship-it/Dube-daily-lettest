import type {ReactNode} from 'react';
import {Inbox} from 'lucide-react';

export interface TableColumn {
  label: string;
  align?: 'left' | 'right';
}

interface DataTableProps {
  columns: TableColumn[];
  rows: ReactNode[][];
  footer?: ReactNode[];
  emptyText?: string;
}

export function DataTable({
  columns,
  rows,
  footer,
  emptyText = 'ገና የለም።',
}: DataTableProps) {
  if (!rows.length) {
    return (
      <div className="flex flex-col items-center justify-center gap-2.5 py-8 text-[#8A93A0] text-sm">
        <Inbox className="w-7 h-7 stroke-[1.6]" />
        <span>{emptyText}</span>
      </div>
    );
  }

  return (
    <div className="-mx-5 px-5 sm:-mx-6 sm:px-6 overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            {columns.map((col, idx) => (
              <th
                key={idx}
                className={`py-2.5 px-3 text-[11.5px] font-bold tracking-wide text-[#6C7A8C] border-b border-black/10 whitespace-nowrap ${
                  col.align === 'right' ? 'text-right' : 'text-left'
                }`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rIdx) => (
            <tr key={rIdx} className="hover:bg-black/[0.025] transition-colors">
              {row.map((cell, cIdx) => (
                <td
                  key={cIdx}
                  className={`py-3.5 px-3 border-b border-black/[0.06] whitespace-nowrap align-middle ${
                    columns[cIdx]?.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer && (
          <tfoot>
            <tr>
              {footer.map((cell, cIdx) => (
                <td
                  key={cIdx}
                  className={`pt-3.5 pb-1 px-3 font-bold text-[#0B5B3E] whitespace-nowrap ${
                    columns[cIdx]?.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

export function KeyValueRow({label, value}: {label: string; value: ReactNode}) {
  return (
    <div className="flex items-center justify-between gap-3 py-3 border-t border-black/[0.07] first:border-t-0">
      <span className="text-sm text-[#5E6B7C]">{label}</span>
      <span className="text-sm font-bold text-[#0B5B3E] text-right">{value}</span>
    </div>
  );
}

export function Tag({
  variant = 'default',
  children,
}: {
  variant?: 'default' | 'ok' | 'no' | 'wa';
  children: ReactNode;
}) {
  const styles = {
    default: 'text-[#5E6B7C] bg-black/[0.05] border-black/10',
    ok: 'text-[#0F6B45] bg-[#0F6B45]/10 border-[#0F6B45]/25',
    no: 'text-rose-700 bg-rose-500/10 border-rose-500/25',
    wa: 'text-amber-800 bg-amber-500/12 border-amber-500/30',
  };
  return (
    <span
      className={`inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full border whitespace-nowrap ${styles[variant]}`}
    >
      {children}
    </span>
  );
}
