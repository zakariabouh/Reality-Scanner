import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnalysisWorkspace } from './components/AnalysisWorkspace';
import { CameraScannerView } from './components/CameraScannerView';
import { DiscoverView } from './components/DiscoverView';
import { HistoryView } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import { NavigationShell, type AppTab } from './components/NavigationShell';
import { ProfileView } from './components/ProfileView';
import { DEMO_SCANS } from './data/demoScans';
import { auth, logOut, signInWithGoogle } from './lib/firebase';
import {
  analyzeImageApi,
  askObjectChatApi,
  checkApiHealth,
  deleteScanFromCloud,
  discoverAskApi,
  fetchInternalsSchematicApi,
  loadLocalHistory,
  loadLocalPreferences,
  runConditionCheckApi,
  saveLocalHistory,
  saveLocalPreferences,
  savePreferencesToCloud,
  saveScanToCloud,
  syncScansFromCloud,
} from './services/clientApi';
import type {
  ChatMessage,
  InternalsSchematic,
  ScanRecord,
  UserPreferences,
} from './types/scanner';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'scan' : 'home';
  });

  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [aiConfigured, setAiConfigured] = useState(true);

  const [userScans, setUserScans] = useState<ScanRecord[]>(() => loadLocalHistory());
  const [demoFavorites, setDemoFavorites] = useState<Record<string, boolean>>({});
  const [demoLocalUpdates, setDemoLocalUpdates] = useState<
    Record<string, Partial<ScanRecord>>
  >({});

  const [activeScanId, setActiveScanId] = useState<string | null>(null);
  const [previousTab, setPreviousTab] = useState<AppTab>('home');
  const [discoverQuery, setDiscoverQuery] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(() => loadLocalPreferences());

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  useEffect(() => {
    checkApiHealth()
      .then((h) => setAiConfigured(h.aiConfigured))
      .catch(() => setAiConfigured(false));
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          const cloudScans = await syncScansFromCloud();
          if (cloudScans.length > 0) {
            setUserScans((prev) => {
              const map = new Map<string, ScanRecord>();
              for (const s of cloudScans) map.set(s.id, s);
              for (const s of prev) {
                if (!map.has(s.id)) map.set(s.id, s);
              }
              const merged = Array.from(map.values()).sort(
                (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
              );
              saveLocalHistory(merged);
              return merged;
            });
          }
        } catch (err) {
          console.warn('Cloud sync skipped:', err);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  const allScans = useMemo<ScanRecord[]>(() => {
    const hydratedDemos = DEMO_SCANS.map((demo) => {
      const overrides = demoLocalUpdates[demo.id] ?? {};
      const favOverride = demoFavorites[demo.id];
      return {
        ...demo,
        ...overrides,
        isFavorite: favOverride !== undefined ? favOverride : demo.isFavorite,
      };
    });
    return [...userScans, ...hydratedDemos];
  }, [userScans, demoFavorites, demoLocalUpdates]);

  const activeScan = useMemo(
    () => allScans.find((s) => s.id === activeScanId) ?? null,
    [allScans, activeScanId],
  );

  const persistUserScans = useCallback((updater: (prev: ScanRecord[]) => ScanRecord[]) => {
    setUserScans((prev) => {
      const next = updater(prev);
      saveLocalHistory(next);
      return next;
    });
  }, []);

  const handleSelectTab = (tab: AppTab) => {
    setActiveScanId(null);
    setActiveTab(tab);
  };

  const handleOpenScan = (scan: ScanRecord) => {
    setPreviousTab(activeTab);
    setActiveScanId(scan.id);
  };

  const handleExploreTopic = (query: string) => {
    setActiveScanId(null);
    setDiscoverQuery(query);
    setActiveTab('discover');
  };

  const handleAnalyzeImage = async (imageDataUrl: string) => {
    setIsAnalyzing(true);
    setAnalysisError(null);
    try {
      const analysis = await analyzeImageApi(imageDataUrl);
      const newScan: ScanRecord = {
        id: `scan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        objectName: analysis.object.name,
        category: analysis.object.category,
        subcategory: analysis.object.subcategory,
        imageDataUrl,
        createdAt: new Date().toISOString(),
        isFavorite: false,
        isDemo: false,
        analysis,
        condition: analysis.conditionAssessment,
        chatHistory: [],
      };

      if (preferences.autoSaveScans) {
        persistUserScans((prev) => [newScan, ...prev]);
        if (user) {
          saveScanToCloud(newScan).catch((err) => console.warn('Cloud save failed:', err));
        }
      } else {
        // Still keep in session state so workspace can display it
        setUserScans((prev) => [newScan, ...prev]);
      }

      setPreviousTab('scan');
      setActiveScanId(newScan.id);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Unable to analyze this photograph.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const updateScanRecord = (scanId: string, updater: (scan: ScanRecord) => ScanRecord) => {
    const isDemo = DEMO_SCANS.some((d) => d.id === scanId);
    if (isDemo) {
      const base = allScans.find((s) => s.id === scanId);
      if (!base) return;
      const updated = updater(base);
      setDemoLocalUpdates((prev) => ({
        ...prev,
        [scanId]: {
          condition: updated.condition,
          internals: updated.internals,
          chatHistory: updated.chatHistory,
        },
      }));
      return;
    }

    let updatedScanRef: ScanRecord | null = null;
    persistUserScans((prev) =>
      prev.map((item) => {
        if (item.id !== scanId) return item;
        updatedScanRef = updater(item);
        return updatedScanRef;
      }),
    );

    if (user && updatedScanRef) {
      saveScanToCloud(updatedScanRef).catch((err) => console.warn('Cloud update failed:', err));
    }
  };

  const handleToggleFavorite = (scanId: string) => {
    const isDemo = DEMO_SCANS.some((d) => d.id === scanId);
    if (isDemo) {
      const current = allScans.find((s) => s.id === scanId)?.isFavorite ?? false;
      setDemoFavorites((prev) => ({ ...prev, [scanId]: !current }));
      return;
    }
    updateScanRecord(scanId, (scan) => ({
      ...scan,
      isFavorite: !scan.isFavorite,
    }));
  };

  const handleDeleteScan = (scanId: string) => {
    if (activeScanId === scanId) setActiveScanId(null);
    persistUserScans((prev) => prev.filter((s) => s.id !== scanId));
    if (user) {
      deleteScanFromCloud(scanId).catch((err) => console.warn('Cloud delete failed:', err));
    }
  };

  const handleRunDeepCondition = async (scan: ScanRecord, focusNotes?: string) => {
    const condition = await runConditionCheckApi(
      scan.imageDataUrl,
      scan.objectName,
      focusNotes,
    );
    updateScanRecord(scan.id, (prev) => ({
      ...prev,
      condition,
    }));
  };

  const handleLoadInternals = async (scan: ScanRecord): Promise<InternalsSchematic> => {
    const schematic = await fetchInternalsSchematicApi(
      scan.objectName,
      scan.category,
      scan.subcategory,
    );
    updateScanRecord(scan.id, (prev) => ({
      ...prev,
      internals: schematic,
    }));
    return schematic;
  };

  const handleSendChat = async (
    scan: ScanRecord,
    question: string,
    focusedComponentName?: string,
  ) => {
    const userMessage: ChatMessage = {
      id: `msg_u_${Date.now()}`,
      role: 'user',
      content: question,
      componentContext: focusedComponentName,
      timestamp: new Date().toISOString(),
    };

    const replyText = await askObjectChatApi({
      question,
      analysis: scan.analysis,
      chatHistory: scan.chatHistory,
      focusedComponentName,
    });

    const assistantMessage: ChatMessage = {
      id: `msg_a_${Date.now() + 1}`,
      role: 'assistant',
      content: replyText,
      componentContext: focusedComponentName,
      timestamp: new Date().toISOString(),
    };

    updateScanRecord(scan.id, (prev) => ({
      ...prev,
      chatHistory: [...prev.chatHistory, userMessage, assistantMessage],
    }));
  };

  const handleUpdatePreferences = (next: UserPreferences) => {
    setPreferences(next);
    saveLocalPreferences(next);
    if (user) {
      savePreferencesToCloud(next).catch((err) => console.warn('Cloud prefs save failed:', err));
    }
  };

  const handleClearLocalHistory = () => {
    persistUserScans(() => []);
  };

  return (
    <NavigationShell
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      onStartScan={() => {
        setActiveScanId(null);
        setActiveTab('scan');
      }}
    >
      {activeScan ? (
        <AnalysisWorkspace
          scan={activeScan}
          enableVoiceInput={preferences.enableVoiceInput}
          onBack={() => setActiveScanId(null)}
          onToggleFavorite={handleToggleFavorite}
          onRunDeepCondition={handleRunDeepCondition}
          onLoadInternals={handleLoadInternals}
          onSendChat={handleSendChat}
          onRetakeOrRescan={() => {
            setActiveScanId(null);
            setActiveTab('scan');
          }}
        />
      ) : (
        <>
          {activeTab === 'home' && (
            <HomeView
              userName={user?.displayName}
              userPhotoUrl={user?.photoURL}
              recentScans={allScans}
              onStartScan={() => setActiveTab('scan')}
              onOpenScan={handleOpenScan}
              onExploreTopic={handleExploreTopic}
              onOpenHistory={() => setActiveTab('history')}
              onOpenProfile={() => setActiveTab('profile')}
            />
          )}

          {activeTab === 'scan' && (
            <CameraScannerView
              aiConfigured={aiConfigured}
              compressUploads={preferences.compressUploads}
              onAnalyzeImage={handleAnalyzeImage}
              isAnalyzing={isAnalyzing}
              analysisError={analysisError}
              onClearError={() => setAnalysisError(null)}
            />
          )}

          {activeTab === 'discover' && (
            <DiscoverView
              initialQuery={discoverQuery}
              onConsumeInitialQuery={() => setDiscoverQuery(null)}
              onAskDiscover={discoverAskApi}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              scans={allScans}
              onOpenScan={handleOpenScan}
              onToggleFavorite={handleToggleFavorite}
              onDeleteScan={handleDeleteScan}
              onStartScan={() => setActiveTab('scan')}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              user={user}
              authReady={authReady}
              preferences={preferences}
              savedScanCount={userScans.length}
              onSignIn={async () => {
                await signInWithGoogle();
              }}
              onSignOut={async () => {
                await logOut();
              }}
              onUpdatePreferences={handleUpdatePreferences}
              onClearLocalHistory={handleClearLocalHistory}
            />
          )}
        </>
      )}
    </NavigationShell>
  );
}
