import puppeteer from "puppeteer";

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms))

async function openSecondPlaylistMultipleTabs() {
  const bravePath = "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser";
  const stringSearch = "cantinazo musica popular agropecuaria y despecho";

  const browser = await puppeteer.launch({
    executablePath: bravePath,
    headless: false,
    args: ["--incognito"], // abre en modo incógnito
  });

  const page = await browser.newPage();

  // Ir a YouTube y buscar
  await page.goto("https://www.youtube.com", { waitUntil: "networkidle2" });
  await page.type("#center > yt-searchbox > div.ytSearchboxComponentInputBox.ytSearchboxComponentInputBoxDark > form > input", stringSearch);
  await page.keyboard.press("Enter");

  await page.waitForSelector("#contents > yt-lockup-view-model", { timeout: 15000 });

  // Buscar específicamente la playlist de Luis Arteaga
  const luisArteagaPlaylist = await page.$eval(
    "#contents > yt-lockup-view-model",
    el => {
      // Verificar si el elemento contiene "Luis Arteaga" en el texto
      const textContent = el.textContent || '';
      if (textContent.includes('Luis Arteaga')) {
        // Buscar el enlace de la playlist completa
        const playlistLink = el.querySelector('a[href*="/playlist?list="]');
        if (playlistLink) {
          return playlistLink.href;
        }
        // Si no encuentra el enlace de playlist, buscar el enlace del video
        const videoLink = el.querySelector('a[href*="/watch?v="]');
        if (videoLink) {
          return videoLink.href;
        }
      }
      return null;
    }
  );

  console.log("Playlist de Luis Arteaga encontrada:", luisArteagaPlaylist);

  if (!luisArteagaPlaylist) {
    console.log("No se encontró la playlist de Luis Arteaga.");
    await browser.close();
    return;
  }

  // Abrir la playlist de Luis Arteaga en varias pestañas (ej: 3 veces)
  const numberOfTabs = 3;
  for (let i = 0; i < numberOfTabs; i++) {
    const newPage = await browser.newPage();
    
    // Deshabilitar el sonido en la pestaña
    await newPage.evaluateOnNewDocument(() => {
      // Deshabilitar el audio al cargar la página
      const originalPlay = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function() {
        this.muted = true;
        this.volume = 0;
        return originalPlay.call(this);
      };
      
      // Interceptar también el método loadstart
      const originalLoadStart = HTMLMediaElement.prototype.addEventListener;
      HTMLMediaElement.prototype.addEventListener = function(type, listener, options) {
        if (type === 'loadstart' || type === 'canplay' || type === 'play') {
          const wrappedListener = function(event) {
            this.muted = true;
            this.volume = 0;
            if (listener) listener.call(this, event);
          };
          return originalLoadStart.call(this, type, wrappedListener, options);
        }
        return originalLoadStart.call(this, type, listener, options);
      };
      
      // Deshabilitar el audio en videos existentes
      const observer = new MutationObserver(() => {
        const videos = document.querySelectorAll('video');
        videos.forEach(video => {
          video.muted = true;
          video.volume = 0;
          // Forzar el silenciado
          video.setAttribute('muted', 'true');
        });
      });
      
      observer.observe(document.body, { childList: true, subtree: true });
      
      // Silenciar videos cada 500ms
      setInterval(() => {
        const videos = document.querySelectorAll('video');
        videos.forEach(video => {
          video.muted = true;
          video.volume = 0;
          video.setAttribute('muted', 'true');
        });
      }, 500);
    });
    
    await newPage.goto(luisArteagaPlaylist, { waitUntil: "networkidle2" });
    
    // Asegurar que todos los videos estén silenciados
    await newPage.evaluate(() => {
      const videos = document.querySelectorAll('video');
      videos.forEach(video => {
        video.muted = true;
        video.volume = 0;
        video.setAttribute('muted', 'true');
        // Pausar y reproducir silenciado
        video.pause();
        video.muted = true;
        video.volume = 0;
        video.play().catch(() => {});
      });
    });
    
    // Esperar a que aparezca el selector específico y hacer clic
    try {
      await newPage.waitForSelector(
        "#page-header > yt-page-header-renderer > yt-page-header-view-model > div.yt-page-header-view-model__page-header-content > div:nth-child(2) > yt-flexible-actions-view-model > div > div:nth-child(1) > button-view-model > a > yt-touch-feedback-shape > div > div.yt-spec-touch-feedback-shape__fill",
        { timeout: 10000 }
      );
      
      await newPage.click(
        "#page-header > yt-page-header-renderer > yt-page-header-view-model > div.yt-page-header-view-model__page-header-content > div:nth-child(2) > yt-flexible-actions-view-model > div > div:nth-child(1) > button-view-model > a > yt-touch-feedback-shape > div > div.yt-spec-touch-feedback-shape__fill"
      );
      
      // Esperar un momento y luego verificar que los videos estén silenciados
      await delay(2000);
      
      // Verificar y forzar silenciado después del clic
      await newPage.evaluate(() => {
        const videos = document.querySelectorAll('video');
        videos.forEach(video => {
          video.muted = true;
          video.volume = 0;
          video.setAttribute('muted', 'true');
        });
        console.log(`Videos silenciados en pestaña: ${videos.length} videos encontrados`);
      });
      
      console.log(`Clic realizado en la pestaña ${i + 1} (sonido deshabilitado)`);
      await delay(3000);
    } catch (error) {
      console.log(`No se pudo hacer clic en la pestaña ${i + 1}:`, error.message);
    }
  }

  // Cerrar la pestaña de búsqueda inicial
  await page.close();
}

openSecondPlaylistMultipleTabs().catch(console.error);
