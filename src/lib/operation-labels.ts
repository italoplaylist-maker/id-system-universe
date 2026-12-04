export const deploymentLabels: Record<string, string> = {
  QUEUED: "Na fila", RUNNING: "Em andamento", SUCCESS: "Concluída", FAILED: "Falhou", CANCELLED: "Cancelada", SUPERSEDED: "Substituída",
};

export const agentLabels: Record<string, string> = {
  AVAILABLE: "Disponível", RECEIVING: "Na fila", RUNNING: "Executando", WAITING: "Aguardando aprovação",
  DONE: "Concluído", ERROR: "Com erro", PAUSED: "Pausado", WORKING: "Executando", IDLE: "Disponível",
  STARTING: "Iniciando", WAITING_APPROVAL: "Aguardando aprovação", COMPLETED: "Concluída", FAILED: "Falhou", CANCELLED: "Cancelada", INTERRUPTED: "Interrompida",
  APPROVAL: "Aguardando aprovação", QUEUED: "Na fila", SUCCEEDED: "Concluída",
};
