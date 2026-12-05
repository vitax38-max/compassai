import { LanguageCode } from './types';

export const TRANSLATIONS: Record<LanguageCode, {
  brandName: string;
  slogan: string;
  nav: {
    home: string;
    chat: string;
    create: string;
    code: string;
    image: string;
    builder: string;
    projects: string;
    library: string;
    settings: string;
    profile: string;
  };
  home: {
    greeting: string;
    subtitle: string;
    placeholder: string;
    send: string;
    quickAccess: string;
    recentProjects: string;
    noProjects: string;
    createFirst: string;
    openProject: string;
    cards: {
      chatDesc: string;
      codeDesc: string;
      imageDesc: string;
      builderDesc: string;
    };
  };
  auth: {
    signIn: string;
    signOut: string;
    signedInAs: string;
    guestBanner: string;
    signInPrompt: string;
  };
  chat: {
    newChat: string;
    history: string;
    placeholder: string;
    send: string;
    stop: string;
    generating: string;
    attachImage: string;
    copy: string;
    copied: string;
    emptyTitle: string;
    emptySubtitle: string;
    deleteChat: string;
  };
  code: {
    title: string;
    subtitle: string;
    promptPlaceholder: string;
    language: string;
    generate: string;
    regenerate: string;
    improve: string;
    diagnose: string;
    fixErrors: string;
    copy: string;
    download: string;
    save: string;
    preview: string;
    editor: string;
    issuesTitle: string;
    noIssues: string;
  };
  image: {
    title: string;
    subtitle: string;
    promptPlaceholder: string;
    style: string;
    aspectRatio: string;
    generate: string;
    regenerate: string;
    variation: string;
    download: string;
    gallery: string;
    emptyGallery: string;
    modelNotice: string;
  };
  builder: {
    title: string;
    subtitle: string;
    promptPlaceholder: string;
    projectType: string;
    build: string;
    modifyPlaceholder: string;
    applyChanges: string;
    regenerateFile: string;
    downloadZip: string;
    saveProject: string;
    codeTab: string;
    previewTab: string;
    filesLabel: string;
    historyLabel: string;
    androidNotice: string;
  };
  projects: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    open: string;
    rename: string;
    duplicate: string;
    download: string;
    delete: string;
    empty: string;
    filesCount: string;
  };
  library: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    all: string;
    images: string;
    code: string;
    projects: string;
    chats: string;
    downloads: string;
    empty: string;
  };
  settings: {
    title: string;
    subtitle: string;
    appearance: string;
    lightMode: string;
    darkMode: string;
    language: string;
    aiModel: string;
    apiStatus: string;
    historyMgmt: string;
    clearChats: string;
    aboutTitle: string;
    version: string;
  };
}> = {
  en: {
    brandName: 'Compass AI',
    slogan: 'Your ideas, your direction.',
    nav: {
      home: 'Home',
      chat: 'Chat AI',
      create: 'Create',
      code: 'Code Studio',
      image: 'Image Studio',
      builder: 'App Builder',
      projects: 'Projects',
      library: 'Library',
      settings: 'Settings',
      profile: 'Profile',
    },
    home: {
      greeting: 'What are we creating today?',
      subtitle: 'Your ideas start here.',
      placeholder: 'Describe an idea, ask a question, or start an app...',
      send: 'Launch',
      quickAccess: 'Creative Studios',
      recentProjects: 'Recent Projects',
      noProjects: 'No projects saved yet. Launch App Builder to generate your first web or Android project.',
      createFirst: 'Open App Builder',
      openProject: 'Open',
      cards: {
        chatDesc: 'Multi-turn Compass reasoning with image understanding & live windows',
        codeDesc: 'Generate, inspect, refactor and debug across languages',
        imageDesc: 'Visual generation with style, SVG vector and web photo controls',
        builderDesc: 'Build multi-file web apps & native Kotlin Compose apps',
      },
    },
    auth: {
      signIn: 'Sign in with Google',
      signOut: 'Sign out',
      signedInAs: 'Signed in as',
      guestBanner: 'Sign in with Google to save your chats, code, images, and projects to your cloud workspace.',
      signInPrompt: 'Connect Google Account',
    },
    chat: {
      newChat: 'New chat',
      history: 'Conversations',
      placeholder: 'Message Compass AI...',
      send: 'Send',
      stop: 'Stop',
      generating: 'Compass is thinking and streaming...',
      attachImage: 'Attach image',
      copy: 'Copy',
      copied: 'Copied',
      emptyTitle: 'Start a conversation',
      emptySubtitle: 'Ask questions, attach screenshots, open interactive windows, or compare Compass engines.',
      deleteChat: 'Delete conversation',
    },
    code: {
      title: 'Code Studio',
      subtitle: 'Generate, inspect, refactor, and fix code with Compass AI.',
      promptPlaceholder: 'Describe the function, component, API, or algorithm to build...',
      language: 'Language',
      generate: 'Generate',
      regenerate: 'Regenerate',
      improve: 'Improve Code',
      diagnose: 'Detect Errors',
      fixErrors: 'Fix with AI',
      copy: 'Copy',
      download: 'Download',
      save: 'Save to Library',
      preview: 'Preview',
      editor: 'Code',
      issuesTitle: 'Diagnostics',
      noIssues: 'No issues detected yet. Run "Detect Errors" to inspect your code.',
    },
    image: {
      title: 'Image Studio',
      subtitle: 'Generate visual concepts, vector SVGs, and web photos with Compass Vision.',
      promptPlaceholder: 'Describe the scene, lighting, composition, and materials...',
      style: 'Style',
      aspectRatio: 'Aspect Ratio',
      generate: 'Generate',
      regenerate: 'Regenerate',
      variation: 'Variation',
      download: 'Download',
      gallery: 'Image History',
      emptyGallery: 'Generated images will appear here.',
      modelNotice: 'Powered by Compass Vision free creative engine.',
    },
    builder: {
      title: 'App Builder',
      subtitle: 'Describe an application and let Compass AI architect the files and live preview.',
      promptPlaceholder: 'Describe the app, features, layout, and user workflow...',
      projectType: 'Project Type',
      build: 'Build Project',
      modifyPlaceholder: 'Describe a change or new feature to apply to this project...',
      applyChanges: 'Apply Changes',
      regenerateFile: 'Regenerate File',
      downloadZip: 'Download ZIP',
      saveProject: 'Save Project',
      codeTab: 'Code',
      previewTab: 'Live Preview',
      filesLabel: 'Project Files',
      historyLabel: 'Modification History',
      androidNotice: 'Native Android Kotlin + Jetpack Compose projects require Android Studio / Gradle to compile and cannot execute directly inside a browser sandbox. Inspect all Kotlin files or download the Gradle project ZIP.',
    },
    projects: {
      title: 'Project Manager',
      subtitle: 'Open, edit, rename, duplicate, or export your generated applications.',
      searchPlaceholder: 'Search projects...',
      open: 'Open in Builder',
      rename: 'Rename',
      duplicate: 'Duplicate',
      download: 'Download ZIP',
      delete: 'Delete',
      empty: 'No saved projects yet. Generate one in App Builder.',
      filesCount: 'files',
    },
    library: {
      title: 'Library',
      subtitle: 'Unified archive of your images, code snippets, projects, chats, and downloads.',
      searchPlaceholder: 'Filter library items...',
      all: 'All',
      images: 'Images',
      code: 'Code',
      projects: 'Projects',
      chats: 'Chats',
      downloads: 'Downloads',
      empty: 'Nothing matches your current filter yet.',
    },
    settings: {
      title: 'Settings',
      subtitle: 'Personalize appearance, language, default Compass engine, and workspace data.',
      appearance: 'Theme',
      lightMode: 'Light Glass',
      darkMode: 'Deep Ocean Dark',
      language: 'Language',
      aiModel: 'Default Compass Model',
      apiStatus: 'Compass Engines & Backend',
      historyMgmt: 'Workspace Data',
      clearChats: 'Clear Chat History',
      aboutTitle: 'About Compass AI',
      version: 'Version 1.0.0',
    },
  },
  es: {
    brandName: 'Compass AI',
    slogan: 'Your ideas, your direction.',
    nav: {
      home: 'Inicio',
      chat: 'Chat AI',
      create: 'Crear',
      code: 'Code Studio',
      image: 'Image Studio',
      builder: 'App Builder',
      projects: 'Proyectos',
      library: 'Biblioteca',
      settings: 'Ajustes',
      profile: 'Perfil',
    },
    home: {
      greeting: 'What are we creating today?',
      subtitle: 'Your ideas start here.',
      placeholder: 'Describe una idea, haz una consulta o inicia una aplicación...',
      send: 'Iniciar',
      quickAccess: 'Estudios Creativos',
      recentProjects: 'Proyectos Recientes',
      noProjects: 'Aún no tienes proyectos guardados. Abre App Builder para crear tu primera app web o Android.',
      createFirst: 'Abrir App Builder',
      openProject: 'Abrir',
      cards: {
        chatDesc: 'Conversación con motores Compass, visión y ventanas interactivas',
        codeDesc: 'Genera, corrige y mejora código en múltiples lenguajes',
        imageDesc: 'Generación visual con Compass Vision, SVG y fotos web',
        builderDesc: 'Crea aplicaciones web y proyectos nativos Kotlin Compose',
      },
    },
    auth: {
      signIn: 'Iniciar con Google',
      signOut: 'Cerrar sesión',
      signedInAs: 'Conectado como',
      guestBanner: 'Inicia sesión con Google para guardar tus chats, códigos, imágenes y proyectos en la nube.',
      signInPrompt: 'Conectar cuenta Google',
    },
    chat: {
      newChat: 'Nuevo chat',
      history: 'Conversaciones',
      placeholder: 'Escribe a Compass AI...',
      send: 'Enviar',
      stop: 'Detener',
      generating: 'Compass está pensando...',
      attachImage: 'Adjuntar imagen',
      copy: 'Copiar',
      copied: 'Copiado',
      emptyTitle: 'Inicia una conversación',
      emptySubtitle: 'Pregunta lo que necesites, abre ventanas interactivas o compara motores Compass.',
      deleteChat: 'Eliminar conversación',
    },
    code: {
      title: 'Code Studio',
      subtitle: 'Genera, inspecciona, mejora y corrige código con Compass AI.',
      promptPlaceholder: 'Describe la función, componente, API o algoritmo que quieres crear...',
      language: 'Lenguaje',
      generate: 'Generar',
      regenerate: 'Regenerar',
      improve: 'Mejorar código',
      diagnose: 'Detectar errores',
      fixErrors: 'Corregir con IA',
      copy: 'Copiar',
      download: 'Descargar',
      save: 'Guardar',
      preview: 'Vista previa',
      editor: 'Código',
      issuesTitle: 'Diagnóstico',
      noIssues: 'Sin errores analizados. Usa "Detectar errores" para revisar el código.',
    },
    image: {
      title: 'Image Studio',
      subtitle: 'Genera imágenes, ilustraciones SVG y fotos reales con Compass Vision.',
      promptPlaceholder: 'Describe la escena, iluminación, composición y materiales...',
      style: 'Estilo',
      aspectRatio: 'Relación de aspecto',
      generate: 'Generate',
      regenerate: 'Regenerar',
      variation: 'Variación',
      download: 'Descargar',
      gallery: 'Historial de imágenes',
      emptyGallery: 'Tus imágenes generadas aparecerán aquí.',
      modelNotice: 'Conectado al motor visual gratuito de Compass Vision.',
    },
    builder: {
      title: 'App Builder',
      subtitle: 'Describe una aplicación y Compass AI generará estructura, archivos y vista previa.',
      promptPlaceholder: 'Describe tu aplicación, funciones, diseño y flujo de uso...',
      projectType: 'Tipo de proyecto',
      build: 'Construir proyecto',
      modifyPlaceholder: 'Describe una modificación o nueva función para este proyecto...',
      applyChanges: 'Aplicar cambios',
      regenerateFile: 'Regenerar archivo',
      downloadZip: 'Descargar ZIP',
      saveProject: 'Guardar proyecto',
      codeTab: 'Código',
      previewTab: 'Preview',
      filesLabel: 'Archivos',
      historyLabel: 'Historial de cambios',
      androidNotice: 'Los proyectos nativos Android con Kotlin y Jetpack Compose requieren Android Studio / Gradle para compilarse y no pueden ejecutarse directamente en un navegador. Puedes inspeccionar todos los archivos Kotlin o descargar el proyecto ZIP.',
    },
    projects: {
      title: 'Project Manager',
      subtitle: 'Abre, edita, renombra, duplica o descarga tus aplicaciones.',
      searchPlaceholder: 'Buscar proyectos...',
      open: 'Abrir en Builder',
      rename: 'Renombrar',
      duplicate: 'Duplicar',
      download: 'Descargar ZIP',
      delete: 'Eliminar',
      empty: 'No hay proyectos guardados todavía.',
      filesCount: 'archivos',
    },
    library: {
      title: 'Biblioteca',
      subtitle: 'Archivo unificado de imágenes, códigos, proyectos, chats y descargas.',
      searchPlaceholder: 'Buscar en la biblioteca...',
      all: 'Todo',
      images: 'Imágenes',
      code: 'Códigos',
      projects: 'Proyectos',
      chats: 'Chats',
      downloads: 'Descargas',
      empty: 'No hay elementos para el filtro actual.',
    },
    settings: {
      title: 'Configuración',
      subtitle: 'Personaliza tema, idioma, modelo Compass predeterminado e historial.',
      appearance: 'Tema',
      lightMode: 'Vidrio Claro',
      darkMode: 'Océano Oscuro',
      language: 'Idioma',
      aiModel: 'Modelo Compass predeterminado',
      apiStatus: 'Motores Compass y Backend',
      historyMgmt: 'Gestión de historial',
      clearChats: 'Borrar historial de chats',
      aboutTitle: 'Información de Compass AI',
      version: 'Versión 1.0.0',
    },
  },
};
