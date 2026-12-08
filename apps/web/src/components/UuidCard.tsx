import { Button, Card, CardHeader, CardTitle, useCopyToClipboard } from '@rexezuge/web';
import { Check, Copy } from 'lucide-react';
import type { ReactElement } from 'react';
import type { UuidBatch } from '../hooks/useUuidBatch';
import { formatUuid, PLACEHOLDER_UUID } from '../lib/uuid';

export interface UuidCardProps {
  uuids: UuidBatch;
  includeDashes: boolean;
}

interface UuidRowProps {
  label: string;
  value: string;
  includeDashes: boolean;
}

function UuidRow({ label, value, includeDashes }: Readonly<UuidRowProps>): ReactElement {
  const { copied, copy } = useCopyToClipboard();
  const displayValue = formatUuid(value, includeDashes ? 'dashed' : 'dashless');
  const copyLabel = `Copy ${label} ${includeDashes ? 'with dashes' : 'without dashes'}`;

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-border)] px-3 py-2">
      <div className="min-w-0">
        <p className="text-xs text-[var(--color-text-muted)]">{label}</p>
        <p className="truncate font-mono text-sm text-[var(--color-text-primary)]" title={displayValue}>
          {displayValue}
        </p>
      </div>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => void copy(displayValue)}
        disabled={value === PLACEHOLDER_UUID}
        aria-label={copied ? `Copied ${label}` : copyLabel}
        title={copied ? 'Copied!' : copyLabel}
      >
        {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
        {copied ? 'Copied' : 'Copy'}
      </Button>
    </div>
  );
}

export function UuidCard({ uuids, includeDashes }: Readonly<UuidCardProps>): ReactElement {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Generated UUIDs</CardTitle>
        <span className="font-mono text-xs text-[var(--color-text-muted)]">v4</span>
      </CardHeader>
      <div className="space-y-2" aria-live="polite">
        <UuidRow label="Random UUID" value={uuids.random} includeDashes={includeDashes} />
        <UuidRow label="UUID starting with a letter" value={uuids.startsWithLetter} includeDashes={includeDashes} />
        <UuidRow label="UUID starting with a number" value={uuids.startsWithNumber} includeDashes={includeDashes} />
      </div>
    </Card>
  );
}
