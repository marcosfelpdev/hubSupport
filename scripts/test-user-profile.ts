import assert from "node:assert/strict";
import {
  classifyWorkLogStatus,
  classifyKanbanStage,
} from "../src/server/routes/profile.routes";

// Testa classificação de status de atendimentos
assert.equal(classifyWorkLogStatus("Solucionado"), "solved");
assert.equal(classifyWorkLogStatus("Finalizadas"), "solved");
assert.equal(classifyWorkLogStatus("Concluído"), "solved");
assert.equal(classifyWorkLogStatus("Realizado"), "realizado");
assert.equal(classifyWorkLogStatus("Em andamento"), "inProgress");
assert.equal(classifyWorkLogStatus("Em progresso"), "inProgress");
assert.equal(classifyWorkLogStatus("Aguardando reunião"), "waiting");
assert.equal(classifyWorkLogStatus("Backlog"), "waiting");
assert.equal(classifyWorkLogStatus("Validação"), "waiting");
assert.equal(classifyWorkLogStatus("Não foi possível realizar"), "other");

// Testa classificação de colunas do Kanban
assert.equal(classifyKanbanStage("Backlog"), "backlog");
assert.equal(classifyKanbanStage("Pendências"), "pendencias");
assert.equal(classifyKanbanStage("Aguardando reunião"), "pendencias");
assert.equal(classifyKanbanStage("Em progresso"), "emProgresso");
assert.equal(classifyKanbanStage("Em andamento"), "emProgresso");
assert.equal(classifyKanbanStage("Validação"), "validacao");
assert.equal(classifyKanbanStage("Em validação"), "validacao");
assert.equal(classifyKanbanStage("Finalizadas"), "finalizadas");
assert.equal(classifyKanbanStage("Solucionado"), "finalizadas");

console.log("✔ Todos os testes de classificação do perfil de usuário passaram.");
