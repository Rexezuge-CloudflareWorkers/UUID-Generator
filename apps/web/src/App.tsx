import { AppPage, NoticeBar, PageHeaderCard } from '@rexezuge/web';
import { Fingerprint } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { ParameterCard } from './components/ParameterCard';
import { RequestLogCard } from './components/RequestLogCard';
import { UuidCard } from './components/UuidCard';
import { useUuidBatch } from './hooks/useUuidBatch';
import { readDashesPreference, writeDashesPreference } from './lib/uuid';

function App(): ReactElement {
  const [includeDashes, setIncludeDashes] = useState(readDashesPreference);
  const { uuids, request, notice, refresh } = useUuidBatch();

  useEffect(() => writeDashesPreference(includeDashes), [includeDashes]);

  return (
    <div className="min-h-screen bg-[var(--color-surface-base)] text-[var(--color-text-primary)]">
      <NoticeBar notice={notice} statusLabels={{ success: 'Success', error: 'Error' }} />

      <AppPage variant="narrow">
        <PageHeaderCard
          icon={<Fingerprint size={20} />}
          title="UUID Generator"
          description="Generate and copy v4 UUIDs — random, starting with a letter, or starting with a number."
        />

        <ParameterCard includeDashes={includeDashes} onIncludeDashesChange={setIncludeDashes} onRefresh={refresh} />

        <UuidCard uuids={uuids} includeDashes={includeDashes} />

        {/* Keyed on the request's timestamp: a new request mounts a fresh card,
            which is what collapses a previously expanded error. */}
        <RequestLogCard key={request?.timestamp ?? 0} request={request} />

        <p className="text-center text-xs text-[var(--color-text-muted)]">
          For more details on the API, see the{' '}
          <a href="/docs" target="_blank" rel="noreferrer" className="text-[var(--color-accent)] hover:underline">
            OpenAPI documentation
          </a>
          .
        </p>
      </AppPage>
    </div>
  );
}

export default App;
