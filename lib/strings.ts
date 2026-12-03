export const strings = {
  interface: {
    collapseSidebar: "Recolher navegação",
    expandSidebar: "Expandir navegação",
    toolDirectory: "Ferramentas",
    toolSearch: "Buscar por nome ou finalidade…",
    allAreas: "Todas",
    filterArea: "Filtrar por área",
    configureEnvironment: "Configurar ambiente",
    catalogCount: (count: number) =>
      `${count} ferramenta${count === 1 ? "" : "s"}`,
    emptyCatalog: "Nenhuma ferramenta corresponde à busca.",
    searchTools: "Buscar ferramenta",
    searchShortcut: "Ctrl K",
    searchPlaceholder: "Digite uma ferramenta ou operação…",
    noToolsFound: "Nenhuma ferramenta encontrada. Tente outro termo.",
    savedEnvironments: "Ambientes salvos",
    storageLabel: "Armazenamento",
    environmentSelectedHint:
      "As próximas operações usam este ambiente. Revise o destino antes de confirmar alterações.",
    copyFailed:
      "Não foi possível copiar. Selecione o identificador e tente novamente.",
    breadcrumb: "Caminho de navegação",
    skip: "Ir para o conteúdo",
    home: "Visão geral",
    closeNavigation: "Fechar navegação",
    theme: "Alternar tema",
    light: "Tema claro",
    dark: "Tema escuro",
    system: "Tema do sistema",
    quickAccess: "Consultas rápidas",
    areas: "Ferramentas",
    homeTitle: "Visão geral",
    homeDescription:
      "Acesse as ferramentas de consulta, roteamento e configuração da sua operação Twilio.",
    environmentHint:
      "Selecione um ambiente antes de consultar ou alterar recursos.",
    execution: "Acompanhamento da operação",
    clientCancel:
      "Interromper o acompanhamento não interrompe operações já enviadas à Twilio.",
    exportScope:
      "A exportação inclui todos os resultados carregados, mesmo com filtros ativos.",
  },
  app: {
    title: "Switchboard",
    description: "Interface visual para operações Twilio",
  },
  operationReview: {
    analyze: "Revisar alvos",
    loading: "Consultando alvos…",
    title: "Alvos revisados",
    hint: "A execução inclui somente os recursos desta prévia. O estado será conferido novamente antes de cada alteração. Revise novamente após cinco minutos ou ao editar os campos.",
    empty:
      "Nenhum recurso elegível encontrado. Confira os campos ou consulte novamente.",
    partial:
      "Consulta limitada a 1.000 recursos por busca. Somente os alvos exibidos serão processados; outros recursos podem existir.",
    invalid: "Prévia inválida ou expirada. Revise os alvos novamente.",
    failed:
      "Não foi possível consultar os alvos. Confira o ambiente e os campos e tente revisar novamente.",
    resource: "Recurso",
    result: "Resultado por alvo",
    pending: "Sem confirmação",
    success: "Concluído",
    warning: "Verificar efeitos adicionais",
    error: "Falha ou resultado não confirmado",
    skipped: "Ignorado",
    skippedChanged: "Ignorado: estado ou vínculo mudou",
    interrupted:
      "Acompanhamento interrompido. Alterações já enviadas podem ter sido aplicadas. Confira os resultados e consulte os recursos antes de executar novamente.",
    recovery:
      "Confira os resultados e consulte o estado atual dos recursos antes de uma nova execução. Uma falha de conexão não garante que a alteração deixou de acontecer.",
    discard:
      "Há preenchimento ou uma operação em andamento nesta página. Sair pode descartar dados e interromper o acompanhamento. Deseja sair?",
  },
  resultSheet: {
    title: "Resultado da consulta",
    close: "Fechar",
    closeIcon: "Fechar painel",
    reopen: "Ver resultado",
    ready: "Resultado da última consulta disponível.",
  },
  operationSheet: {
    title: {
      running: "Executando operação…",
      success: "Operação concluída",
      partial: "Concluída com pendências",
      error: "A operação falhou",
      cancelled: "Operação cancelada",
    },
    processing: (current: number, total: number) =>
      `Processando o item ${current} de ${total}`,
    outcome: {
      success: "Todos os itens foram processados sem pendências.",
      partial: "Alguns itens ficaram pendentes. Confira a tabela abaixo.",
      error:
        "A execução foi interrompida por um erro. Os resultados já recebidos foram mantidos.",
      cancelled:
        "Você cancelou a operação. Cancelar interrompe os próximos itens, mas não desfaz uma alteração já enviada à Twilio.",
    },
    lockedHint:
      "Esta janela não fecha enquanto a operação roda. Use “Cancelar operação” para interromper.",
    cancel: "Cancelar operação",
    close: "Fechar",
    closeIcon: "Fechar painel",
    logShow: "Ver log",
    logHide: "Ocultar log",
    reopen: "Ver resultado da última execução",
  },
  common: {
    storageSaveFailed:
      "Não foi possível salvar. Seu preenchimento foi mantido; verifique o armazenamento do navegador e tente novamente.",
    storageError:
      "Não foi possível acessar o armazenamento do navegador. Algumas alterações podem não ter sido salvas.",
    dismiss: "Fechar aviso",
    errors: {
      auth: "Credenciais inválidas ou sem permissão.",
      notFound: "Recurso não encontrado.",
      conflict: "Recurso já existe.",
      validation: "Parâmetros inválidos.",
      external: "Erro na API do Twilio. Tente novamente.",
      internal: "Erro interno do servidor.",
      retryAuth: "credenciais inválidas ou sem permissão",
      retryNotFound: "recurso não encontrado",
      rateLimit: "limite de requisições excedido",
      http: (status: number) => `erro HTTP ${status}`,
      retryExternal: "erro na API do Twilio",
      missingCredentials:
        "Credenciais não configuradas. Selecione um ambiente.",
    },
    validation: {
      invalidBody: "Corpo da requisição inválido",
      workspaceRequired: "O campo 'workspaceSid' é obrigatório",
      skillRequired: "O campo 'skill' é obrigatório",
      invalidSkillLevel: "O nível da skill deve ser um número entre 0 e 5",
      addressRequired: "O campo 'address' é obrigatório",
      invalidPageToken: "Token de página inválido",
      invalidCredentials: "Credenciais em formato inválido",
      phoneRequired: "O campo 'phoneNumber' é obrigatório",
      invalidPhone: "Número de telefone inválido",
      invalidWorkspaceSid:
        "Workspace SID inválido. Formato esperado: WS + 32 caracteres hex",
      identifierRequired: "O campo 'identifier' é obrigatório",
      taskRequired: "O campo 'taskSid' é obrigatório",
      invalidTaskSid:
        "Task SID inválido. Formato esperado: WT + 32 caracteres hex",
      participantsRequired:
        "O campo 'participants' deve ser um array não vazio",
      noValidParticipants: "Nenhum participante válido informado",
    },
    retry: {
      attemptFailed: (label: string, attempt: number, safeMessage: string) =>
        `${label}: tentativa ${attempt} falhou: ${safeMessage}. Tentando novamente...`,
      failed: (label: string, attempts: number, safeMessage: string) =>
        `${label}: falhou após ${attempts} tentativas: ${safeMessage}`,
    },
    placeholders: {
      workspaceSid: "WSxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      accountSid: "ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      taskSid: "WTxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      phone: "Ex.: +5511999999999",
      localPhone: "DDD + número, ex.: 11999999999",
      worker: "SID (WK…) ou nome amigável exato",
      skill: "suporte-tecnico",
      level: "5",
    },
    autocomplete: {
      deleteValue: "Excluir valor salvo",
      saveValue: (value: string) => `+ Salvar “${value}”`,
      saveMessage: "+ Salvar mensagem atual",
    },
    cancel: "Cancelar",
    search: "Buscar",
    clear: "Limpar",
    refresh: "Atualizar",
    processing: "Processando...",
    loadingPage: "Carregando página...",
    operationProgress: "Progresso da operação",
    save: "Salvar",
    comingSoon: "Em breve",
    logOfOperations: "Log de operações",
    recentHistory: {
      title: "Consultas recentes neste navegador",
      reuse: "Executar novamente esta consulta",
      queryColumn: "Registro",
      dateColumn: "Executada em",
    },
    noEnvironmentSelected: {
      title: "Nenhum ambiente selecionado",
      message: "Selecione um ambiente antes de executar operações.",
      link: "Gerenciar ambientes",
    },
    empty: "vazio",
    unknown: "Erro desconhecido",
    networkError: "Erro de rede",
    unexpectedError: "Erro inesperado",
    notAvailable: "Não disponível",
    apiConnectionError: "Erro ao conectar com a API",
    aborted: "Operação cancelada",
    remove: "Remover",
    workspaceSidInvalid: "Deve começar com WS e ter 34 caracteres",
    contextEnvironmentMismatch:
      "Este link foi aberto a partir de outro ambiente. Os campos não foram reaproveitados. Volte ao ambiente de origem ou informe os identificadores do ambiente atual.",
    phoneDigitsOnly: "Deve conter apenas dígitos",
    waitingForOperations: "Aguardando operações...",
    warningBadge: {
      label: "Atenção",
      tooltip:
        "Esta operação modifica dados no Twilio. Revise os campos antes de executar.",
    },
    writeNotice:
      "Esta operação altera dados na Twilio. Confira o ambiente e os alvos antes de confirmar.",
  },
  sidebar: {
    navigationAriaLabel: "Navegação principal",
    title: "Switchboard",
    toggleLabel: "Alternar navegação lateral",
    environment: "Ambiente",
    noEnvironment: "Nenhum ambiente",
    noEnvironmentRegistered: "Nenhum ambiente cadastrado",
    configureEnvironments: "Configurações",
    footer: {
      toggleThemePress: "Pressione",
      toggleThemeKey: "d",
      toggleThemeHint: "para alternar tema",
    },
    sections: {
      conversations: "Conversations",
      taskrouter: "TaskRouter",
      numbers: "Números",
      settings: "Configurações",
    },
    nav: {
      numbers: {
        listNumbers: {
          label: "Listar Senders do WhatsApp",
        },
      },
      conversations: {
        fetchByParticipant: {
          label: "Conversations por Número",
        },
        close: {
          label: "Encerrar por Número",
        },
      },
      taskrouter: {
        searchTasks: {
          label: "Consultar Task",
        },
      },
      config: {
        manageEnvironments: {
          label: "Ambientes Twilio",
        },
        manageContacts: {
          label: "Contatos Salvos",
        },
        manageVariables: {
          label: "Valores de Autocomplete",
        },
      },
    },
  },
  dashboard: {
    title: "Switchboard",
    subtitle: "Execute operações Twilio por uma interface simples e segura.",
    intro: {
      badge: "Dashboard Twilio",
      features: {
        credentials: "Credenciais armazenadas localmente",
        realtime: "Streaming de resultados em tempo real",
        multienv: "Suporte a múltiplos ambientes",
      },
      toolsHeading: "Ferramentas disponíveis",
    },
    tools: {
      conversations: {
        label: "Conversations",
        description:
          "Consulte Conversations por SID ou número e encerre os ativos.",
      },
      taskrouter: {
        label: "TaskRouter",
        description:
          "Consulte Tasks e Workers, encerre Tasks por fila e gerencie skills e plugins.",
      },
      settings: {
        label: "Configurações",
        description: "Gerencie ambientes Twilio, contatos e valores salvos.",
      },
      numbers: {
        label: "Números",
        description:
          "Liste os Senders do WhatsApp e veja o serviço de cada número.",
      },
    },
  },
  conversations: {
    page: {
      title: "Conversations",
      subtitle: "Consulte Conversations, veja mensagens e encerre os ativos.",
      metadata: {
        title: "Ferramentas para Conversations",
        description:
          "Consulte Conversations por SID ou número de WhatsApp e encerre os ativos.",
      },
      intro: {
        badge: "Conversations API",
        features: {
          channel: "WhatsApp e SMS",
          batch: "Operações em lote",
          realtime: "Resultados em tempo real",
        },
        toolsHeading: "Ferramentas disponíveis",
      },
    },
    consult: {
      searchTasksForNumber: "Buscar Tasks deste número",
      title: "Consultar Conversation",
      subtitle:
        "Veja detalhes, participantes e mensagens de um Conversation pelo SID.",
      details: "Detalhes",
      messages: "Mensagens",
      tabs: "Informações do Conversation",
      result: "Resultado da consulta",
      retry: "Tentar novamente",
      sidLabel: "Conversation SID",
      active: "Ativa",
      inactive: "Inativa",
      closed: "Encerrada",
      unknownState: "Estado indisponível",
      loadingDetails: "Carregando detalhes…",
      loadingPage: "Carregando consulta de Conversation…",
      loadingMessages: "Carregando mensagens…",
      detailsError:
        "Não foi possível consultar os detalhes. Verifique o SID e o ambiente e tente novamente.",
      messagesError:
        "Não foi possível consultar as mensagens. Verifique o SID e o ambiente e tente novamente.",
      invalidInput:
        "Dados da consulta inválidos. Verifique o SID e as credenciais.",
      apiError:
        "Não foi possível consultar o Conversation. Verifique o SID e as credenciais e tente novamente.",
    },
    fetch: {
      metadata: {
        title: "Detalhes do Conversation por SID",
        description:
          "Consulte dados gerais, atributos e participantes de um Conversation pelo SID.",
      },
      result: {
        dateCreated: "Criada em",
        dateUpdated: "Atualizada em",
        attributes: "Atributos",
        participants: "Participantes",
        noParticipants: "Nenhum participante encontrado",
        type: "Tipo",
        address: "Endereço",
        proxy: "Proxy",
        added: "Adicionado:",
        updated: "Atualizado:",
        messagingServiceSid: "Messaging Service SID",
      },
    },
    history: {
      sidLabel: "Conversation SID",
      sidPlaceholder: "CHxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      sidInvalid: "Deve começar com CH e ter 34 caracteres",
      metadata: {
        title: "Mensagens do Conversation por SID",
        description:
          "Pesquise, filtre e exporte as mensagens de um Conversation pelo SID.",
      },
      filters: {
        contentLabel: "Buscar no conteúdo",
        contentPlaceholder: "Busque por conteúdo da mensagem",
        authorLabel: "Autor",
        allAuthors: "Todos os autores",
        startDateLabel: "Data inicial",
        endDateLabel: "Data final",
        clear: "Limpar filtros",
      },
      export: {
        filename: (sid: string) => `conversation-${sid}.csv`,
        button: "Exportar CSV",
        columns: [
          "Índice",
          "Message SID",
          "Autor",
          "Data",
          "Conteúdo",
          "Anexos",
        ],
      },
      result: {
        messagesHeading: "Mensagens",
        filteredMessageCount: (filtered: number, total: number) =>
          `${filtered} de ${total} mensagem(ns)`,
        empty: "Nenhuma mensagem encontrada neste Conversation.",
        noFilteredMessages: "Nenhuma mensagem corresponde aos filtros.",
        limitWarning:
          "Exibindo as 1.000 mensagens mais recentes. Os filtros e a exportação consideram apenas essas mensagens.",
        dateUnavailable: "Data indisponível",
        systemAuthor: "Sistema",
        copyMessageSid: (sid: string) => `Copiar SID da mensagem ${sid}`,
        copySidHint: "Clique para copiar o SID",
        sidCopied: "SID copiado!",
        sidCopyError:
          "Não foi possível copiar. Selecione o SID e copie manualmente.",
        noText: "Mensagem sem conteúdo de texto",
        attachment: "Anexo",
      },
    },
    closeSingle: {
      button: "Encerrar Conversation",
      closing: "Encerrando…",
      ariaLabel: (sid: string) => `Encerrar o Conversation ativo ${sid}`,
      confirmTitle: "Encerrar este Conversation?",
      confirmDescription: (sid: string) =>
        `O Conversation ${sid} será encerrado. Esta ação não pode ser desfeita e afeta apenas esta conversa.`,
      confirmAction: "Encerrar Conversation",
      success: "Conversation encerrado com sucesso.",
      notActive:
        "O Conversation não está mais ativo. Seu estado foi atualizado; nenhum encerramento foi realizado.",
      error:
        "Não foi possível confirmar o encerramento. Atualize a consulta para verificar o estado antes de tentar novamente.",
    },
    close: {
      log: {
        searching: (address: string) => `Buscando conversas para ${address}...`,
        searchLabel: (address: string) => `Busca de conversas (${address})`,
        noActive: (address: string) =>
          `Nenhuma conversa ativa encontrada para ${address}`,
        closeLabel: (sid: string) => `Fechar conversa ${sid}`,
        closed: (sid: string) => `Conversa ${sid} fechada com sucesso`,
        start: (count: number) =>
          `Iniciando processamento de ${count} número(s)...`,
        done: (totalClosed: number, totalErrors: number) =>
          `Concluído. ${totalClosed} conversa(s) fechada(s), ${totalErrors} erro(s).`,
        found: (count: number, address: string) =>
          `${count} conversa(s) ativa(s) encontrada(s) para ${address}`,
      },
      breadcrumb: "Encerrar por Número",
      title: "Encerrar Conversations por número",
      subtitle: "Encerre os Conversations ativos de um ou mais números.",
      metadata: {
        title: "Encerrar Conversations por Número",
        description:
          "Encerre os Conversations ativos de um ou mais números de telefone.",
      },
      phoneLabel: "Número de telefone",
      invalidPhone:
        "Informe um número brasileiro com DDD, com ou sem +55 ou whatsapp:+55",
      maxExceeded: (max: number) => `; máximo de ${max} por vez`,
      addPhone: "Adicionar número",
      removePhone: "Remover número",
      submit: "Encerrar Conversations",
      submitHintFields:
        "Informe ao menos um número válido e selecione um ambiente para revisar os alvos.",
      submitHintReview:
        "Para liberar “Encerrar Conversations”, clique antes em “Revisar alvos”.",
      submitHintEmpty:
        "A revisão não encontrou Conversations ativos para encerrar.",
      confirmTitle: "Encerrar conversations?",
      confirmDescription: (n: number, environment: string) =>
        `No ambiente ${environment}, serão encerrados somente os Conversations ativos da prévia, vinculados aos ${n} número(s) abaixo. Recursos que mudaram de estado serão ignorados. Esta ação não pode ser desfeita.`,
      confirmTargets: "Números que serão consultados",
      confirmAction: "Encerrar Conversations revisadas",
      sheetDescription: (n: number, environment: string) =>
        `${n} número(s) · Ambiente: ${environment}`,
      summary: {
        prefix: "Concluído:",
        closed: (n: number) => `${n} conversation(s) encerrada(s)`,
        errors: (n: number) => `${n} erro(s)`,
      },
      history: {
        item: (total: number, closed: number) =>
          `${total} número(s) · ${closed} encerrada(s)`,
        itemErrors: (n: number) => ` — ${n} erro(s)`,
      },
    },
    fetchByParticipant: {
      loadingPage: "Carregando Conversations por Número…",
      loadingResults: "Buscando Conversations vinculados ao número…",
      progress: (pages: number, count: number) =>
        `Buscando todas as conversas… ${pages} página(s) consultada(s), ${count} conversa(s) encontrada(s). As ativas aparecem primeiro.`,
      cancelled:
        "Busca cancelada. Os resultados exibidos são parciais e podem não incluir todas as conversas ativas.",
      searchFailed:
        "Não foi possível concluir a busca. Os resultados exibidos são parciais. Faça uma nova busca para tentar novamente.",
      invalidPhone: "Informe o DDD e o número com 10 ou 11 dígitos, sem +55.",
      breadcrumb: "Conversations por Número",
      title: "Conversations por número",
      subtitle: "Encontre os Conversations de um número de WhatsApp.",
      metadata: {
        title: "Conversations por Número",
        description:
          "Encontre os Conversations de um número de WhatsApp e abra detalhes ou mensagens.",
      },
      phoneLabel: "Número de telefone",
      filterLabel: "Filtrar por estado",
      stateOptions: {
        all: "Todos",
        active: "Ativas",
        inactive: "Inativas",
        closed: "Fechadas",
      },
      results: {
        none: "Nenhuma conversa encontrada para esse número.",
        noneFiltered: (state: string) =>
          `Nenhuma conversa com estado "${state}" encontrada.`,
        count: (n: number) => `${n} conversa(s) encontrada(s)`,
        totalSuffix: (n: number) => ` · ${n} total`,
        dateCreated: "Criada:",
        dateUpdated: "Atualizada:",
        identity: "Identidade:",
        loadMore: "Exibir mais",
        consultConversation: "Consultar Conversation",
      },
      history: {
        item: (n: number) => `${n} conversa(s)`,
      },
    },
  },
  taskrouter: {
    closeTasksByQueueServer: {
      taskCloseReason: "Encerrada em lote pelo Switchboard",
      queuesFailed: "Não foi possível listar as filas do Workspace.",
      invalidQueue: "Informe um SID de fila válido.",
      invalidScope: "Selecione quais tasks deseja encerrar.",
      invalidMessage: "A mensagem deve ter até 1.600 caracteres.",
      processing: (sid: string) => `Verificando a task ${sid}.`,
      messageSent: (sid: string) =>
        `Mensagem enviada ao Conversation vinculado à task ${sid}.`,
      conversationAlreadyClosed: (sid: string) =>
        `O Conversation vinculado à task ${sid} já estava encerrado. A mensagem não foi enviada e a task segue para encerramento.`,
      conversationClosed: (sid: string) =>
        `Conversation vinculado à task ${sid} encerrado.`,
      closed: (sid: string) => `Task ${sid} encerrada.`,
      reasons: {
        changed: (sid: string) =>
          `Task ${sid} ignorada porque mudou desde a revisão.`,
        missing_conversation: (sid: string) =>
          `Task ${sid} mantida aberta por falta de vínculo válido com um Conversation.`,
        message_failed: (sid: string) =>
          `Task ${sid} mantida aberta porque o envio da mensagem não foi confirmado.`,
        conversation_close_failed: (sid: string) =>
          `Task ${sid} mantida aberta porque o encerramento do Conversation não foi confirmado.`,
        read_failed: (sid: string) =>
          `Não foi possível revalidar a task ${sid}.`,
        close_failed: (sid: string) =>
          `Não foi possível confirmar o encerramento da task ${sid}.`,
      },
      done: "Processamento da fila concluído.",
    },
    workspace: {
      remembered: "Workspace reutilizado nas ferramentas deste ambiente.",
      list: "Selecionar por nome",
      refresh: "Atualizar Workspaces",
      selected: (name: string) => `${name} · Reutilizado neste ambiente`,
      loading: "Buscando Workspaces…",
      choose: "Workspaces da conta",
      placeholder: "Selecione um Workspace",
      option: (name: string, sid: string) => `${name || sid} · ${sid}`,
      empty: "Nenhum Workspace encontrado nesta conta.",
      more: "Carregar mais Workspaces",
      loadError:
        "Não foi possível listar os Workspaces. Confira o ambiente e as permissões ou informe o SID.",
    },
    workspaceRequired: {
      title: "Vincule um Workspace ao ambiente",
      subtitle: "O TaskRouter usa o Workspace vinculado ao ambiente ativo.",
      steps: [
        "Abra Configurações → Ambientes Twilio.",
        "Edite o ambiente ativo, liste os Workspaces da conta e escolha um.",
        "Salve o ambiente e volte a esta ferramenta.",
      ],
      link: "Ir para Ambientes Twilio",
    },
    closeTasksByQueue: {
      title: "Encerrar tasks por fila",
      breadcrumb: "Encerrar tasks por fila",
      subtitle:
        "Encerre as tasks pendentes ou em atendimento de uma fila, com mensagem opcional.",
      metadata: {
        title: "Encerrar tasks por fila",
        description:
          "Revise e encerre as tasks de uma fila, com mensagem opcional no Conversation vinculado.",
      },
      workspaceLabel: "Workspace",
      workspaceLinked: (name: string, sid: string) => `${name || sid} (${sid})`,
      workspaceRequired: "Nenhum Workspace vinculado a este ambiente.",
      workspaceChange: "Alterar em Ambientes Twilio",
      queue: {
        label: "Fila",
        loading: "Buscando filas…",
        choose: "Filas do Workspace",
        option: (name: string, sid: string) =>
          name ? `${name} · ${sid}` : sid,
        empty: "Nenhuma fila neste Workspace.",
        searchPlaceholder: "Busque pelo nome ou SID",
        noMatch: "Nenhuma fila encontrada.",
        retry: "Tentar novamente",
        loadError: "Não foi possível buscar as filas.",
        required: "Selecione uma fila da lista.",
      },
      scope: {
        legend: "Quais tasks encerrar",
        options: {
          waiting: {
            label: "Aguardando atendimento",
            hint: "Cancela as tasks pendentes e reservadas.",
          },
          assigned: {
            label: "Em atendimento",
            hint: "Move as tasks atribuídas a um Worker para finalização (wrapping).",
          },
          both: {
            label: "Ambos",
            hint: "Cancela as aguardando e move as em atendimento para finalização (wrapping).",
          },
        },
      },
      message: {
        label: "Mensagem (opcional)",
        placeholder:
          "Enviada no Conversation vinculado a cada task. Ex.: Encerramos este atendimento.",
        counter: (count: number, limit: number) =>
          `${count}/${limit} caracteres`,
        tooLong: (limit: number) =>
          `A mensagem pode ter no máximo ${limit} caracteres.`,
      },
      analyze: "Revisar tasks",
      analyzing: "Consultando tasks…",
      submit: "Encerrar tasks",
      submitHintFields:
        "Informe o Workspace, selecione uma fila e mantenha a mensagem dentro do limite para revisar as tasks.",
      submitHintReview:
        "Para liberar “Encerrar tasks”, clique antes em “Revisar tasks”.",
      submitHintEmpty:
        "Nenhuma task da fila corresponde ao filtro escolhido; não há o que encerrar.",
      review: {
        title: "Tasks revisadas",
        summary: (count: number, queue: string) =>
          `${count} task(s) na fila ${queue}`,
        waiting: (count: number) => `Aguardando atendimento: ${count}`,
        assigned: (count: number) => `Em atendimento: ${count}`,
        hint: "A execução inclui somente as tasks desta prévia. O estado e a fila são conferidos de novo antes de cada alteração. Revise novamente após cinco minutos ou ao alterar os campos.",
        partial:
          "A prévia mostra no máximo 1.000 tasks. Outras tasks podem existir na fila e não serão processadas.",
        columnTask: "Task",
        columnStatus: "Estado atual",
        status: {
          pending: "Pendente",
          reserved: "Reservada",
          assigned: "Em atendimento",
        },
      },
      confirm: {
        title: "Encerrar tasks da fila?",
        description: (count: number, queue: string, environment: string) =>
          `No ambiente ${environment}, serão encerradas as ${count} task(s) da fila ${queue} listadas na prévia. Tasks cujo estado ou fila mudou serão ignoradas. Esta ação não pode ser desfeita.`,
        effects: {
          waiting: "Tasks aguardando serão canceladas.",
          assigned:
            "Tasks em atendimento serão movidas para finalização (wrapping).",
          both: "Tasks aguardando serão canceladas. Tasks em atendimento serão movidas para finalização (wrapping).",
        },
        conversationClose:
          "O Conversation vinculado a cada task será encerrado. Tasks sem Conversation vinculado serão encerradas sem esse passo.",
        withMessage:
          "A mensagem informada será enviada no Conversation vinculado a cada task antes de ela ser encerrada.",
        withoutMessage: "Nenhuma mensagem será enviada.",
        action: (count: number) => `Encerrar ${count} task(s)`,
      },
      results: {
        title: "Resultado por task",
        columnTask: "Task",
        columnResult: "Resultado",
        columnMessage: "Mensagem",
        columnReason: "Detalhe",
        status: {
          pending: "Aguardando",
          success: "Encerrada",
          skipped: "Ignorada",
          error: "Erro",
        },
        message: {
          not_requested: "Não solicitada",
          not_sent: "Não enviada",
          sent: "Enviada",
          failed: "Falhou",
        },
        reason: {
          changed: "O estado ou a fila mudou desde a prévia.",
          missing_conversation: "Sem Conversation vinculado para a mensagem.",
          message_failed: "Falha ao enviar a mensagem.",
          conversation_close_failed: "Falha ao encerrar o Conversation.",
          read_failed: "Falha ao reler a task antes de alterá-la.",
          close_failed: "Falha ao encerrar a task.",
        },
        none: "—",
      },
      summary: {
        prefix: "Concluído:",
        closed: (count: number) => `${count} task(s) encerrada(s)`,
        skipped: (count: number) => `${count} ignorada(s)`,
        errors: (count: number) => `${count} erro(s)`,
        messages: (count: number) => `${count} mensagem(ns) enviada(s)`,
      },
      sheet: {
        title: {
          running: "Encerrando tasks…",
          success: "Operação concluída",
          partial: "Concluída com pendências",
          error: "A operação falhou",
          cancelled: "Operação cancelada",
        },
        description: (queue: string, environment: string) =>
          `Fila: ${queue} · Ambiente: ${environment}`,
        processing: (current: number, total: number) =>
          `Processando a task ${current} de ${total}`,
        lockedHint:
          "Esta janela não fecha enquanto a operação roda. Use “Cancelar operação” para interromper.",
        cancel: "Cancelar operação",
        close: "Fechar",
        closeIcon: "Fechar painel",
        outcome: {
          success: (closed: number) =>
            `${closed} task(s) encerrada(s) sem pendências.`,
          partial: (closed: number) =>
            `${closed} task(s) encerrada(s), mas algumas ficaram pendentes.`,
          error:
            "A execução foi interrompida por um erro. Os resultados já recebidos foram mantidos.",
          cancelled:
            "Você cancelou a operação. Cancelar interrompe o envio das próximas tasks, mas não desfaz uma alteração já enviada à Twilio. As tasks sem resultado confirmado seguem com estado pendente: confira a fila antes de executar de novo.",
        },
        pendingTitle: "Pendências",
        pending: {
          notProcessed: (count: number) =>
            `${count} task(s) sem resultado confirmado. Confira o estado na fila antes de executar de novo.`,
          errors: (count: number) =>
            `${count} task(s) com erro. Consulte a coluna Detalhe.`,
          skipped: (count: number) =>
            `${count} task(s) ignorada(s) porque o estado ou a fila mudou, ou por falta de Conversation vinculado.`,
        },
        logShow: "Ver log",
        logHide: "Ocultar log",
        reopen: "Ver resultado da última execução",
      },
    },
    workerManagement: {
      title: "Gerenciar Workers",
      subtitle: "Consulte Workers e altere suas skills e plugins do Flex.",
      loading: "Carregando gerenciamento de Workers…",
      workspaceLabel: "Workspace SID",
      workspacePlaceholder: "WSxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      modeLabel: "Modo de gerenciamento de Workers",
      modes: { individual: "Worker individual", batch: "Alteração em lote" },
      individualHint:
        "Consulte um agente para ver o estado atual e alterar suas skills ou configurações do Flex.",
      batchHint:
        "As alterações serão aplicadas a todos os Workers informados. Este modo não consulta detalhes individuais.",
      refreshing: "Consultando o estado atual do Worker…",
      selectFirst:
        "Consulte um Worker na aba Detalhes antes de alterar suas configurações.",
      consultWorker: "Consultar Worker",
      selectedTarget: (name: string, sid: string) => `Worker: ${name} (${sid})`,
      current: {
        skills: "Skills atuais do Worker",
        features: "Configurações atuais do Flex",
      },
      noSkills: "Nenhuma skill configurada.",
      noLevel: "Nível não definido",
      noFeatures:
        "Nenhuma sobrescrita de configuração encontrada neste Worker.",
      undefinedFeature: "Estado não definido",
      featureOverridesHint:
        "Estes valores são sobrescritas do Worker. A ausência de um valor não significa que o recurso está desabilitado no Flex.",
      invalidConfiguration:
        "Não foi possível interpretar a configuração atual. Consulte os atributos completos antes de alterar.",
      operationRunning:
        "Há uma alteração de Workers em andamento. Aguarde a conclusão ou cancele antes de iniciar outra alteração ou mudar os alvos.",
      viewOperation: "Ver operação",
      tabsLabel: "Operações de Workers",
      tabs: {
        details: "Detalhes",
        skills: "Skills",
        features: "Plugins do Flex",
      },
      actions: {
        addSkill: "Adicionar skill",
        configureFeature: "Configurar plugin",
      },
    },
    updateWorkerFeature: {
      title: "Configurar plugins do Flex",
      subtitle: "Ative ou desative um plugin do Flex em um ou mais Workers.",
      workspaceLabel: "Workspace SID",
      workspacePlaceholder: "WSxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      workersLabel: "Workers",
      workerLabel: (position: number) => `Worker ${position}`,
      addWorker: "Adicionar Worker",
      removeWorker: (position: number) => `Remover Worker ${position}`,
      workersPlaceholder: "SID (WK…) ou nome amigável exato",
      featureLabel: "Nome do plugin",
      featurePlaceholder: "Letras, números, - e _ (ex.: dasa_cdc_integration)",
      enabledLabel: "Estado do plugin",
      enabled: "Habilitado (true)",
      disabled: "Desabilitado (false)",
      submit: "Aplicar plugin aos Workers",
      confirmTitle: "Confirmar alteração do plugin",
      confirmDescription: (
        feature: string,
        enabled: boolean,
        count: number,
        workspace: string,
        environment: string
      ) =>
        `Definir o plugin ${feature} como ${enabled ? "habilitado" : "desabilitado"} em ${count} Worker(s) do Workspace ${workspace}, no ambiente ${environment}? As alterações já aplicadas não serão desfeitas ao cancelar.`,
      sheetDescription: (
        feature: string,
        enabled: boolean,
        count: number,
        environment: string
      ) =>
        `Plugin ${feature} ${enabled ? "habilitado" : "desabilitado"} · ${count} worker(s) · Ambiente: ${environment}`,
      invalidInput:
        "Dados inválidos. Confira os Workers, o nome do plugin, o estado e as credenciais. O limite é de 10 Workers por operação.",
      invalidAttributes: "Os atributos existentes têm uma estrutura inválida.",
      connectionError:
        "Não foi possível concluir a operação. Confira o ambiente e consulte os Workers antes de tentar novamente.",
      cancelled:
        "Cancelamento solicitado. Alterações já aplicadas serão mantidas; uma atualização em andamento ainda pode ser concluída.",
      processingWorker: (sid: string) => `Processando Worker ${sid}...`,
      updatedWorker: (sid: string) => `Worker ${sid} atualizado.`,
      failedWorker: (sid: string) =>
        `Não foi possível atualizar o Worker ${sid}. Confira se ele existe no Workspace e consulte seu estado antes de tentar novamente.`,
      invalidWorkerAttributes: (sid: string) =>
        `Worker ${sid} não foi alterado: os atributos ou a configuração do plugin têm uma estrutura inválida.`,
      summary: (updated: number, errors: number) =>
        `Concluído: ${updated} Worker(s) atualizado(s) e ${errors} erro(s).`,
    },
    page: {
      title: "TaskRouter",
      subtitle:
        "Consulte Tasks e Workers, encerre Tasks por fila e gerencie skills e plugins.",
      metadata: {
        title: "Ferramentas para TaskRouter",
        description:
          "Consulte Tasks e Workers, encerre Tasks por fila e gerencie skills e plugins.",
      },
      intro: {
        badge: "TaskRouter API",
        features: {
          routing: "Roteamento de tasks",
          workers: "Workers e filas",
        },
        toolsHeading: "Ferramentas disponíveis",
      },
    },
    assignWorkers: {
      log: {
        invalidWorkers: (maxItems: number) =>
          `Informe entre 1 e ${maxItems} Workers válidos`,
        start: (count: number) =>
          `Iniciando processamento de ${count} worker(s)...`,
        done: (
          totalUpdated: number,
          totalSkipped: number,
          totalErrors: number
        ) =>
          `Concluído. ${totalUpdated} worker(s) atualizado(s), ${totalSkipped} ignorado(s), ${totalErrors} erro(s).`,
        searching: (identifier: string) => `Buscando worker: ${identifier}...`,
        searchLabel: (identifier: string) => `Busca de worker (${identifier})`,
        notFound: (identifier: string) =>
          `Worker não encontrado: ${identifier}`,
        addingSkill: (workerSid: string, skill: string) =>
          `Worker encontrado: ${workerSid}. Adicionando skill "${skill}"...`,
        updateLabel: (workerSid: string) => `Atualizar worker ${workerSid}`,
        updated: (skill: string, identifier: string, workerSid: string) =>
          `Skill "${skill}" adicionada ao worker ${identifier} (${workerSid})`,
      },
      breadcrumb: "Adicionar Skill a Workers",
      title: "Adicionar skill a Workers",
      subtitle: "Adicione uma skill a vários Workers por SID ou nome amigável.",
      workspaceSidLabel: "Workspace SID",
      skillLabel: "Nome da skill",
      levelLabel: "Nível",
      levelOptional: "(opcional)",
      workersLabel: "Workers",
      workerLabel: (position: number) => `Worker ${position}`,
      workerPlaceholder: "SID (WK…) ou nome amigável exato",
      addWorker: "Adicionar Worker",
      removeWorker: (position: number) => `Remover Worker ${position}`,
      submit: "Atribuir Workers",
      confirmTitle: "Atribuir workers?",
      confirmDescription: (skill: string, n: number, workspaceSid: string) =>
        `Você está prestes a adicionar a skill "${skill}" a ${n} worker(s) no workspace ${workspaceSid}.`,
      confirmAction: "Atribuir",
      sheetDescription: (skill: string, n: number, environment: string) =>
        `Skill ${skill} · ${n} worker(s) · Ambiente: ${environment}`,
      summary: {
        updated: (n: number) => `${n} worker(s) atualizados`,
        skipped: (n: number) => `${n} ignorados`,
        errors: (n: number) => `${n} erros`,
      },
      history: {
        item: (n: number) => `${n} atualizado(s)`,
        itemSkipped: (n: number) => ` — ${n} ignorado(s)`,
        itemErrors: (n: number) => ` — ${n} erro(s)`,
      },
    },
    fetchWorker: {
      breadcrumb: "Detalhes do Worker",
      title: "Detalhes do Worker",
      subtitle:
        "Veja atividade, skills e atributos de um Worker por SID ou nome amigável.",
      workspaceSidLabel: "Workspace SID",
      identifierLabel: "Worker SID ou nome amigável",
      result: {
        skills: "Skills",
        level: (n: number) => `nível ${n}`,
        dateCreated: "Criado em",
        dateUpdated: "Atualizado em",
        dateStatusChanged: "Atividade alterada em",
        fullAttributes: "Atributos completos",
      },
    },
    searchTasks: {
      openConversation: "Consultar Conversation vinculado",
      relatedResources: "Continuar investigação",
      log: {
        workspaceNotFound: (workspaceSid: string) =>
          `Workspace não encontrado: ${workspaceSid}`,
        taskNotFound: (taskSid: string) => `Task não encontrada: ${taskSid}`,
      },
      duration: {
        seconds: (seconds: number) => `${seconds}s`,
        minutes: (minutes: number, seconds: number) =>
          `${minutes}m ${seconds}s`,
        hours: (hours: number, minutes: number) => `${hours}h ${minutes}m`,
      },
      breadcrumb: "Consultar Task",
      title: "Consultar Task",
      subtitle:
        "Consulte uma Task por SID ou pelo número de telefone do contato.",
      metadata: {
        title: "Consultar Task",
        description:
          "Consulte uma Task por SID ou encontre Tasks de voz e WhatsApp pelo número do contato.",
      },
      workspaceSidLabel: "Workspace SID",
      modeSid: "Por SID",
      modePhone: "Por Telefone",
      taskSidLabel: "Task SID",
      taskSidInvalid: "Deve começar com WT e ter 34 caracteres",
      phoneLabel: "Número de telefone",
      submit: "Buscar",
      result: {
        limitWarning:
          "A consulta foi limitada às primeiras 1.000 Tasks encontradas. Existem mais resultados; esta lista não representa o total.",
        count: (n: number) => `${n} task(s) encontrada(s)`,
        none: "Nenhuma task encontrada para esse número.",
        workflow: "Workflow",
        queue: "Fila",
        priority: "Prioridade",
        age: "Idade",
        dateCreated: "Criada em",
        attributes: "Atributos",
        channelVoice: "Voz",
        channelWhatsapp: "WhatsApp",
        channelUnknown: "Desconhecido",
        copySid: "Copiar SID",
        sidCopied: "Copiado!",
      },
      history: {
        itemPhone: (n: number) => `${n} task(s)`,
      },
    },
  },
  contacts: {
    input: {
      saveContact: (value: string) => `Salvar “${value}” como contato`,
      removeContact: "Excluir contato",
      namePlaceholder: "João Silva",
    },
    manager: {
      deleteAriaLabel: "Excluir contato",
      breadcrumb: "Contatos Salvos",
      title: "Contatos salvos",
      subtitle: "Dê nomes aos números usados nos formulários.",
      metadata: {
        title: "Contatos Salvos",
        description:
          "Salve nomes e números de telefone para preencher formulários mais rápido.",
      },
      addButton: "Novo contato",
      addTitle: "Novo contato",
      editTitle: "Editar contato",
      emptyTitle: "Nenhum contato cadastrado",
      emptyHint: "Clique em",
      emptyHintLink: "Novo contato",
      emptyHintSuffix: "para começar",
      deleteConfirm: (name: string) =>
        `Excluir "${name}"? Esta ação não pode ser desfeita.`,
      deleteButton: "Confirmar exclusão",
    },
    form: {
      nameLabel: "Nome",
      namePlaceholder: "João Silva",
      phoneLabel: "Número (DDD + número)",
      phonePlaceholder: "11999999999",
      saveButton: "Salvar",
    },
  },
  variables: {
    groups: {
      workspaceSids: "Workspace SIDs",
      skillNames: "Skills",
      workerIdentifiers: "Workers",
      conversationSids: "Conversation SIDs",
      closeMessages: "Mensagens de encerramento",
    },
    manager: {
      editAriaLabel: "Editar valor salvo",
      deleteAriaLabel: "Excluir valor salvo",
      breadcrumb: "Valores de Autocomplete",
      title: "Valores de autocomplete",
      subtitle: "Gerencie os valores sugeridos nos campos, por ambiente.",
      metadata: {
        title: "Valores de Autocomplete",
        description:
          "Gerencie os valores sugeridos nos campos dos formulários, por ambiente.",
      },
      addButton: "Adicionar",
      valueLabel: "Valor",
      valuePlaceholder: "Digite um valor",
      saveButton: "Salvar",
      emptyHint: "Nenhum valor salvo",
      environmentLabel: "Ambiente ativo:",
      deleteConfirm: (val: string) =>
        `Excluir "${val}"? Esta ação não pode ser desfeita.`,
      deleteButton: "Confirmar exclusão",
    },
  },
  environments: {
    page: {
      title: "Configurações",
      subtitle: "Gerencie ambientes, contatos e valores salvos.",
      metadata: {
        title: "Configurações do Switchboard",
        description: "Gerencie ambientes Twilio, contatos e valores salvos.",
      },
      intro: {
        badge: "Configurações",
        features: {
          multienv: "Múltiplos ambientes",
          local: "Dados locais e privados",
          aux: "Recursos auxiliares",
        },
        toolsHeading: "Ferramentas disponíveis",
      },
      tools: {
        manage: {
          label: "Ambientes Twilio",
          description:
            "Cadastre credenciais e escolha a conta usada nas operações.",
        },
        contacts: {
          label: "Contatos Salvos",
          description: "Dê nomes aos números usados nos formulários.",
        },
        variables: {
          label: "Valores de Autocomplete",
          description:
            "Gerencie os valores sugeridos nos campos, por ambiente.",
        },
      },
    },
    manager: {
      breadcrumb: "Ambientes Twilio",
      title: "Ambientes Twilio",
      subtitle: "Cadastre credenciais e escolha a conta usada nas operações.",
      metadata: {
        title: "Ambientes Twilio",
        description:
          "Cadastre, teste e selecione as credenciais Twilio de cada ambiente.",
      },
      addButton: "Novo ambiente",
      addTitle: "Novo ambiente",
      editTitle: "Editar ambiente",
      emptyTitle: "Nenhum ambiente cadastrado",
      emptyHint:
        "Cadastre a conta Twilio que deseja consultar. Um ambiente reúne um nome, o Account SID e o Auth Token fornecidos pela sua equipe técnica.",
      setupSteps: [
        "Peça à equipe técnica as credenciais da conta Twilio e confirme se ela é de homologação ou produção.",
        "Crie um ambiente com um nome que identifique claramente a conta.",
        "Teste a conexão, salve e selecione o ambiente. Confira o destino antes de consultar ou alterar dados.",
      ],
      localCredentials:
        "As credenciais ficam salvas em texto simples neste navegador. Use um perfil confiável e não compartilhe o Auth Token.",
      deleteConfirm: (name: string) =>
        `Excluir "${name}"? Esta ação não pode ser desfeita.`,
      deleteButton: "Confirmar exclusão",
    },
    card: {
      active: "Ativo",
      accountSidLabel: "Account SID",
      authTokenLabel: "Auth Token",
      selectButton: "Selecionar",
      selectAriaLabel: (name: string) => `Selecionar ambiente ${name}`,
      workspaceLabel: "Workspace",
      workspaceMissing: "Não vinculado. Edite o ambiente para escolher um.",
      editAriaLabel: "Editar ambiente",
      deleteAriaLabel: "Excluir ambiente",
    },
    form: {
      workspace: {
        label: "Workspace do TaskRouter",
        linked: (name: string, sid: string) =>
          `Workspace vinculado: ${name || sid} (${sid})`,
        missing:
          "Nenhum Workspace vinculado. As ferramentas do TaskRouter ficam indisponíveis até você escolher um.",
        needCredentials:
          "Preencha o Account SID e o Auth Token para listar os Workspaces da conta.",
        list: "Listar Workspaces",
        refresh: "Atualizar Workspaces",
        loading: "Buscando Workspaces…",
        placeholder: "Selecione um Workspace",
        option: (name: string, sid: string) => `${name || sid} · ${sid}`,
        empty: "Nenhum Workspace encontrado nesta conta.",
        more: "Carregar mais Workspaces",
        loadError:
          "Não foi possível listar os Workspaces. Confira as credenciais e as permissões.",
        changedAccount:
          "O Account SID mudou: escolha novamente o Workspace desta conta.",
      },
      nameLabel: "Nome do ambiente",
      namePlaceholder: "Homologação",
      nameRequired: "Nome obrigatório",
      accountSidLabel: "Account SID",
      accountSidRequired: "Account SID obrigatório",
      accountSidInvalid: "Deve começar com AC e ter 34 caracteres",
      authTokenLabel: "Auth Token",
      authTokenPlaceholder: "Auth Token (32 caracteres)",
      authTokenRequired: "Auth Token obrigatório",
      authTokenInvalid: "Deve ter exatamente 32 caracteres",
      showTokenAriaLabel: "Revelar token",
      hideTokenAriaLabel: "Ocultar token",
      saveButton: "Salvar",
      cancelButton: "Cancelar",
      testButton: "Testar conexão",
      testingButton: "Testando...",
      testSuccess: "Conexão bem-sucedida",
      testError: "Credenciais inválidas ou sem permissão",
    },
  },
  numbers: {
    page: {
      title: "Números",
      subtitle: "Liste os Senders do WhatsApp e veja o serviço de cada número.",
      metadata: {
        title: "Números WhatsApp da Conta",
        description:
          "Liste os Senders do WhatsApp da conta e veja o serviço de cada número.",
      },
      intro: {
        badge: "Numbers API",
        features: {
          classification: "Classificação por serviço",
          filtering: "Filtros e ordenação",
          realtime: "Dados em tempo real",
        },
        toolsHeading: "Ferramentas disponíveis",
      },
    },
    list: {
      breadcrumb: "Listar Senders do WhatsApp",
      title: "Listar Senders do WhatsApp",
      subtitle:
        "Liste os Senders do WhatsApp e veja o serviço de cada número. O serviço Programmable Chat é apenas uma estimativa.",
      classificationHint:
        "Conversations indica uma configuração de endereço encontrada. Programmable Chat é uma classificação estimada para os demais números e não comprova a origem do serviço.",
      metadata: {
        title: "Listar Senders do WhatsApp",
        description:
          "Liste, filtre e exporte os Senders do WhatsApp, com serviço Conversations ou Programmable Chat (estimado).",
      },
      submit: "Listar Senders do WhatsApp",
      partialWarning:
        "Uma das fontes da Twilio não respondeu. Os resultados exibidos são parciais.",
      truncatedWarning:
        "A conta possui mais resultados do que o limite carregado. A lista está incompleta.",
      table: {
        colSid: "SID",
        sheetName: "Senders",
        colMark: "Marca / Identificação",
        colNumber: "Número",
        colService: "Serviço",
        filterAll: "Todos",
        filterConversations: "Conversations",
        filterPchat: "Programmable Chat (estimado)",
        searchPlaceholder: "Busque por nome ou número",
        searchLabel: "Buscar Senders por nome ou número",
        empty: "Nenhum número encontrado.",
        emptyFiltered: "Nenhum número corresponde ao filtro.",
        count: (n: number) => `${n} número(s) encontrado(s)`,
        countFiltered: (n: number, total: number) =>
          `${n} de ${total} número(s)`,
        export: "Exportar",
        exportCsv: "CSV",
        exportExcel: "Excel",
        exportFilename: "whatsapp-senders",
      },
    },
  },
} as const
