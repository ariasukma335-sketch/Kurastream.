import {useCallback, useEffect, useRef, useState} from 'react';
import {AuthModal} from './components/AuthModal';
import {FloatingBottomNav} from './components/FloatingBottomNav';
import {LoadingScreen} from './components/LoadingScreen';
import {MinigameModal} from './components/MinigameModal';
import {NotificationSheet} from './components/NotificationSheet';
import {PointStoreModal} from './components/PointStoreModal';
import {PremiumModal} from './components/PremiumModal';
import {TopHeader} from './components/TopHeader';
import {useAppStore} from './hooks/useAppStore';
import {useMangaStore} from './hooks/useMangaStore';
import {fetchHomeFeed, fetchSchedule} from './lib/api';
import {fetchMangaHome} from './lib/mangaApi';
import {configureNativeSystemBars} from './lib/nativeBridge';
import type {ActiveRoute, HomeAnimeItem, ScheduleDayGroup} from './types/anime';
import type {ContentMode, MangaHomeData} from './types/manga';
import {CatalogView} from './views/CatalogView';
import {DetailView} from './views/DetailView';
import {GlobalChatView} from './views/GlobalChatView';
import {HomeView} from './views/HomeView';
import {KoleksiView} from './views/KoleksiView';
import {MangaCatalogView} from './views/MangaCatalogView';
import {MangaDetailView} from './views/MangaDetailView';
import {MangaHomeView} from './views/MangaHomeView';
import {MangaKoleksiView} from './views/MangaKoleksiView';
import {MangaReaderView} from './views/MangaReaderView';
import {MangaSearchView} from './views/MangaSearchView';
import {ProfilView} from './views/ProfilView';
import {SearchView} from './views/SearchView';
import {WatchView} from './views/WatchView';

export default function App() {
  const [contentMode, setContentMode] = useState<ContentMode>(() => {
    try {
      return localStorage.getItem('kurastream_content_mode') === 'manga' ? 'manga' : 'anime';
    } catch {
      return 'anime';
    }
  });
  const [routeStack, setRouteStack] = useState<ActiveRoute[]>([{name: 'tabs', tab: 'beranda'}]);
  const [isClosing, setIsClosing] = useState(false);
  const [routeAnimKey, setRouteAnimKey] = useState(0);
  const currentRoute = routeStack[routeStack.length - 1];

  // Track exact tap position for iPhone-style zoom open/close animation
  const lastTapOriginRef = useRef<{x: string; y: string}>({x: '50%', y: '45%'});
  const scrollPositionsRef = useRef<number[]>([]);
  const closeTimerRef = useRef<number | null>(null);

  // Anime data
  const [popularToday, setPopularToday] = useState<HomeAnimeItem[]>([]);
  const [latestRelease, setLatestRelease] = useState<HomeAnimeItem[]>([]);
  const [schedule, setSchedule] = useState<ScheduleDayGroup[]>([]);
  const [loadingHome, setLoadingHome] = useState(true);
  const [homeError, setHomeError] = useState<string | null>(null);

  // Manga data
  const [mangaHome, setMangaHome] = useState<MangaHomeData | null>(null);
  const [loadingMangaHome, setLoadingMangaHome] = useState(false);
  const [mangaHomeError, setMangaHomeError] = useState<string | null>(null);

  const [showMinigame, setShowMinigame] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const [showPointStore, setShowPointStore] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const hasAutoPromptedAuthRef = useRef(false);

  const store = useAppStore();
  const mangaStore = useMangaStore();

  useEffect(() => {
    configureNativeSystemBars();
  }, []);

  useEffect(() => {
    if (!splashDone || !store.authReady || store.isAuthenticated) return;
    if (hasAutoPromptedAuthRef.current) return;
    hasAutoPromptedAuthRef.current = true;
    store.openAuthModal();
  }, [splashDone, store.authReady, store.isAuthenticated, store]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const px = Math.max(12, Math.min(88, Math.round((e.clientX / vw) * 100)));
      const py = Math.max(12, Math.min(88, Math.round((e.clientY / vh) * 100)));
      lastTapOriginRef.current = {x: `${px}%`, y: `${py}%`};
    };
    document.addEventListener('pointerdown', onPointerDown, {passive: true, capture: true});
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, {capture: true});
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  const loadInitialData = useCallback(() => {
    setLoadingHome(true);
    setHomeError(null);
    Promise.all([fetchHomeFeed(), fetchSchedule().catch(() => [])])
      .then(([home, sched]) => {
        setPopularToday(home.popularToday || []);
        setLatestRelease(home.latestRelease || []);
        setSchedule(sched || []);
      })
      .catch((err) => {
        setHomeError(err instanceof Error ? err.message : 'Gagal memuat data Wajik45 API');
      })
      .finally(() => setLoadingHome(false));
  }, []);

  const loadMangaHomeData = useCallback(() => {
    setLoadingMangaHome(true);
    setMangaHomeError(null);
    fetchMangaHome()
      .then((data) => setMangaHome(data))
      .catch((err) => {
        setMangaHomeError(err instanceof Error ? err.message : 'Gagal memuat beranda manga');
      })
      .finally(() => setLoadingMangaHome(false));
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    if (contentMode === 'manga' && !mangaHome && !loadingMangaHome) {
      loadMangaHomeData();
    }
  }, [contentMode, mangaHome, loadingMangaHome, loadMangaHomeData]);

  const handleChangeMode = useCallback((nextMode: ContentMode) => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setIsClosing(false);
    scrollPositionsRef.current = [];
    setContentMode(nextMode);
    try {
      localStorage.setItem('kurastream_content_mode', nextMode);
    } catch {
      // Ignore storage failures
    }
    window.scrollTo(0, 0);
    setRouteStack([{name: 'tabs', tab: 'beranda'}]);
    setRouteAnimKey((k) => k + 1);
  }, []);

  const navigate = useCallback((next: ActiveRoute) => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setIsClosing(false);

    if (
      next.name === 'manga-catalog' ||
      next.name === 'manga-search' ||
      next.name === 'manga-detail' ||
      next.name === 'manga-reader'
    ) {
      setContentMode('manga');
      try {
        localStorage.setItem('kurastream_content_mode', 'manga');
      } catch {
        // Ignore
      }
    }

    if (next.name === 'tabs') {
      scrollPositionsRef.current = [];
      window.scrollTo(0, 0);
      setRouteStack([next]);
    } else {
      scrollPositionsRef.current.push(window.scrollY);
      window.scrollTo(0, 0);
      setRouteStack((prev) => [...prev, next]);
    }
    setRouteAnimKey((k) => k + 1);
  }, []);

  const goBack = useCallback(() => {
    if (isClosing) return;
    const savedY = scrollPositionsRef.current.pop() ?? 0;
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      setIsClosing(false);
      closeTimerRef.current = null;
      setRouteStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : [{name: 'tabs', tab: 'beranda'}]));
      setRouteAnimKey((k) => k + 1);
      window.requestAnimationFrame(() => {
        window.scrollTo(0, savedY);
      });
    }, 220);
  }, [isClosing]);

  const activeTab = currentRoute.name === 'tabs' ? currentRoute.tab : undefined;
  const showBottomNav = currentRoute.name === 'tabs';
  const isMangaReader = currentRoute.name === 'manga-reader';
  const isMangaMode = contentMode === 'manga';
  const isOverlayRoute = currentRoute.name !== 'tabs';
  const transitionClass = isOverlayRoute
    ? isClosing
      ? 'ios-app-close'
      : 'ios-app-open'
    : 'ios-tab-fade';

  return (
    <div
      className="relative min-h-screen overflow-x-clip bg-[#07070B] text-zinc-100"
      style={
        {
          '--app-origin-x': lastTapOriginRef.current.x,
          '--app-origin-y': lastTapOriginRef.current.y,
        } as React.CSSProperties
      }
    >
      {/* Lightweight ambient gradient backdrop (zero CSS blur filters for 60fps mobile) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 ${
          isMangaMode
            ? 'bg-[radial-gradient(circle_at_10%_4%,rgba(14,165,233,0.16),transparent_36%),radial-gradient(circle_at_92%_28%,rgba(99,102,241,0.12),transparent_34%),radial-gradient(circle_at_45%_96%,rgba(16,185,129,0.09),transparent_40%)]'
            : 'bg-[radial-gradient(circle_at_8%_4%,rgba(249,115,22,0.16),transparent_36%),radial-gradient(circle_at_94%_26%,rgba(245,158,11,0.11),transparent_34%),radial-gradient(circle_at_45%_96%,rgba(225,29,72,0.1),transparent_40%)]'
        }`}
      />

      {!isMangaReader && (
        <TopHeader
          profile={store.profile}
          localAvatarDataUrl={store.localAvatarDataUrl}
          levelInfo={store.levelInfo}
          isAuthenticated={store.isAuthenticated}
          currentTab={activeTab}
          unreadCount={latestRelease.length}
          contentMode={contentMode}
          onChangeMode={handleChangeMode}
          onNavigate={navigate}
          onOpenNotifications={() => setShowNotifications(true)}
          onOpenAuth={store.openAuthModal}
        />
      )}

      <main
        key={routeAnimKey}
        className={`${transitionClass} ${
          isMangaReader ? 'relative' : 'relative mx-auto max-w-7xl px-4 sm:px-6'
        }`}
      >
        {currentRoute.name === 'tabs' && currentRoute.tab === 'beranda' && (
          isMangaMode ? (
            <MangaHomeView
              data={mangaHome}
              history={mangaStore.history}
              loading={loadingMangaHome}
              error={mangaHomeError}
              onRetry={loadMangaHomeData}
              onNavigate={navigate}
            />
          ) : (
            <HomeView
              popularToday={popularToday}
              latestRelease={latestRelease}
              schedule={schedule}
              history={store.history}
              loading={loadingHome}
              error={homeError}
              onRetry={loadInitialData}
              onNavigate={navigate}
              onOpenMinigame={() => setShowMinigame(true)}
            />
          )
        )}

        {currentRoute.name === 'tabs' && currentRoute.tab === 'katalog' && (
          isMangaMode ? (
            <MangaCatalogView onBack={goBack} onNavigate={navigate} />
          ) : (
            <CatalogView onBack={goBack} onNavigate={navigate} />
          )
        )}

        {currentRoute.name === 'tabs' && currentRoute.tab === 'chat' && (
          <GlobalChatView
            profile={store.profile}
            localAvatarDataUrl={store.localAvatarDataUrl}
            levelInfo={store.levelInfo}
            isAuthenticated={store.isAuthenticated}
            isAdmin={store.isAdmin}
            onOpenAuth={store.openAuthModal}
          />
        )}

        {currentRoute.name === 'tabs' && currentRoute.tab === 'koleksi' && (
          isMangaMode ? (
            <MangaKoleksiView
              bookmarks={mangaStore.bookmarks}
              history={mangaStore.history}
              onRemoveBookmark={mangaStore.toggleBookmark}
              onClearHistory={mangaStore.clearHistory}
              onNavigate={navigate}
            />
          ) : (
            <KoleksiView
              bookmarks={store.bookmarks}
              history={store.history}
              onRemoveBookmark={store.toggleBookmark}
              onClearHistory={store.clearHistory}
              onNavigate={navigate}
            />
          )
        )}

        {currentRoute.name === 'tabs' && currentRoute.tab === 'profil' && (
          <ProfilView
            profile={store.profile}
            localAvatarDataUrl={store.localAvatarDataUrl}
            levelInfo={store.levelInfo}
            myCommentCount={store.myCommentCount}
            isAuthenticated={store.isAuthenticated}
            isAdmin={store.isAdmin}
            bookmarks={store.bookmarks}
            history={store.history}
            episodeChoices={Array.from(
              new Map(
                [...popularToday, ...latestRelease].map((ep) => [ep.episodeSlug, ep]),
              ).values(),
            ).slice(0, 12)}
            onUpdateName={store.updateProfileName}
            onUpdateBanner={store.updateProfileBanner}
            onUpdateAvatar={store.updateProfileAvatar}
            onSpinGacha={store.spinGacha}
            onOpenPremiumModal={() => setShowPremiumModal(true)}
            onOpenPointStore={() => setShowPointStore(true)}
            onOpenAuth={store.openAuthModal}
            onSignOut={() => void store.signOutUser()}
            onNavigate={navigate}
            onOpenMinigame={() => setShowMinigame(true)}
          />
        )}

        {currentRoute.name === 'catalog' && (
          <CatalogView
            initialGenre={currentRoute.initialGenre}
            onBack={goBack}
            onNavigate={navigate}
          />
        )}

        {currentRoute.name === 'search' && (
          <SearchView
            initialQuery={currentRoute.initialQuery}
            onBack={goBack}
            onNavigate={navigate}
          />
        )}

        {currentRoute.name === 'detail' && (
          <DetailView
            slug={currentRoute.slug}
            hintPoster={currentRoute.hintPoster}
            hintTitle={currentRoute.hintTitle}
            isBookmarked={store.isBookmarked(currentRoute.slug)}
            isPremium={store.profile.isPremium}
            localAvatarDataUrl={store.localAvatarDataUrl}
            history={store.history}
            comments={store.getComments(currentRoute.slug)}
            onWatchComments={store.watchComments}
            onToggleBookmark={store.toggleBookmark}
            onAddComment={(text) => store.addComment(currentRoute.slug, text)}
            onBack={goBack}
            onNavigate={navigate}
          />
        )}

        {currentRoute.name === 'watch' && (
          <WatchView
            episodeSlug={currentRoute.episodeSlug}
            animeSlugHint={currentRoute.animeSlug}
            hintPoster={currentRoute.hintPoster}
            isLiked={store.getEpisodeLikeState(currentRoute.episodeSlug).likedByMe}
            likeCount={store.getEpisodeLikeState(currentRoute.episodeSlug).count}
            isBookmarked={Boolean(
              currentRoute.animeSlug && store.isBookmarked(currentRoute.animeSlug),
            )}
            isPremium={store.profile.isPremium}
            localAvatarDataUrl={store.localAvatarDataUrl}
            watchSeconds={store.profile.watchSeconds}
            points={store.profile.points}
            pointWatchSeconds={store.profile.pointWatchSeconds}
            lastPointsAwardedAt={store.lastPointsAwardedAt}
            levelInfo={store.levelInfo}
            comments={store.getComments(currentRoute.episodeSlug)}
            onWatchComments={store.watchComments}
            onWatchEpisodeLikes={store.watchEpisodeLikes}
            onToggleLike={() => store.toggleLike(currentRoute.episodeSlug)}
            onToggleBookmark={store.toggleBookmark}
            onSetEpisodeBanner={(ep) => {
              if (!store.profile.isPremium) {
                setShowPremiumModal(true);
                return;
              }
              store.updateProfileBanner({
                bannerId: store.profile.bannerId || 'legend-galaxy',
                bannerRarity: 'Legend',
                customBannerUrl: undefined,
                bannerEpisodeSlug: ep.episodeSlug,
                bannerEpisodeTitle: ep.episodeTitle,
                bannerPoster: ep.poster,
              });
            }}
            onRecordWatch={store.recordWatch}
            onAddWatchSeconds={store.addWatchSeconds}
            onAddComment={(text) => store.addComment(currentRoute.episodeSlug, text)}
            onBack={goBack}
            onNavigate={navigate}
          />
        )}

        {/* Manga Routes */}
        {currentRoute.name === 'manga-catalog' && (
          <MangaCatalogView
            initialGenre={currentRoute.initialGenre}
            initialType={currentRoute.initialType}
            showBack
            onBack={goBack}
            onNavigate={navigate}
          />
        )}

        {currentRoute.name === 'manga-search' && (
          <MangaSearchView
            initialQuery={currentRoute.initialQuery}
            onBack={goBack}
            onNavigate={navigate}
          />
        )}

        {currentRoute.name === 'manga-detail' && (
          <MangaDetailView
            slug={currentRoute.slug}
            hintCover={currentRoute.hintCover}
            hintTitle={currentRoute.hintTitle}
            isBookmarked={mangaStore.isBookmarked(currentRoute.slug)}
            isChapterRead={mangaStore.isChapterRead}
            onToggleBookmark={mangaStore.toggleBookmark}
            onBack={goBack}
            onNavigate={navigate}
          />
        )}

        {currentRoute.name === 'manga-reader' && (
          <MangaReaderView
            chapterSlug={currentRoute.chapterSlug}
            mangaSlugHint={currentRoute.mangaSlug}
            mangaTitleHint={currentRoute.mangaTitle}
            hintCover={currentRoute.hintCover}
            isChapterRead={mangaStore.isChapterRead}
            onRecordRead={mangaStore.recordRead}
            onBack={goBack}
            onNavigate={navigate}
          />
        )}
      </main>

      {showBottomNav && activeTab && (
        <FloatingBottomNav
          activeTab={activeTab}
          contentMode={contentMode}
          onNavigate={navigate}
        />
      )}

      <MinigameModal open={showMinigame} onClose={() => setShowMinigame(false)} />

      <NotificationSheet
        open={showNotifications}
        items={latestRelease}
        onClose={() => setShowNotifications(false)}
        onNavigate={navigate}
      />

      <AuthModal
        open={store.authModalOpen}
        onClose={store.closeAuthModal}
      />

      <PremiumModal
        open={showPremiumModal}
        isAuthenticated={store.isAuthenticated}
        profile={store.profile}
        onOpenAuth={store.openAuthModal}
        onClose={() => setShowPremiumModal(false)}
      />

      <PointStoreModal
        open={showPointStore}
        isAuthenticated={store.isAuthenticated}
        profile={store.profile}
        onOpenAuth={store.openAuthModal}
        onPointsCredited={store.addPurchasedPoints}
        onClose={() => setShowPointStore(false)}
      />

      <LoadingScreen
        ready={!loadingHome}
        isMangaMode={isMangaMode}
        onFinish={() => setSplashDone(true)}
      />
    </div>
  );
}
