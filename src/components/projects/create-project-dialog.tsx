"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateProject } from "@/hooks/use-projects";
import { ApiClientError } from "@/lib/api-client";

const PALETTE = ["#38bdf8", "#a78bfa", "#34d399", "#fbbf24", "#f472b6", "#fb923c"];

export function CreateProjectDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [accent, setAccent] = useState(PALETTE[0]);
  const createProject = useCreateProject();

  async function handleCreate() {
    try {
      await createProject.mutateAsync({ name, description: description || undefined, category: category || undefined, accent });
      toast.success(`${name} cadastrado.`);
      setOpen(false);
      setName("");
      setDescription("");
      setCategory("");
      setAccent(PALETTE[0]);
    } catch (error) {
      toast.error(error instanceof ApiClientError ? error.message : "Não foi possível cadastrar o sistema.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="primary" size="sm">
          <Plus className="h-4 w-4" /> Novo sistema
        </Button>
      </DialogTrigger>
      <DialogContent title="Novo sistema" description="Agrupe recursos de um ou mais provedores.">
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-muted">Nome</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do sistema" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted">Descrição (opcional)</label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descrição do sistema" />
          </div>
          <label className="block space-y-1 text-xs text-muted">Categoria (opcional)<Input maxLength={60} value={category} onChange={(event) => setCategory(event.target.value)} /></label>
          <div>
            <label className="mb-1 block text-xs text-muted">Cor de identificação</label>
            <div className="flex gap-2">
              {PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAccent(c)}
                  className="h-6 w-6 rounded-full"
                  style={{ backgroundColor: c, outline: accent === c ? `2px solid ${c}` : "none", outlineOffset: 2 }}
                  aria-label={`Selecionar cor ${c}`}
                />
              ))}
            </div>
          </div>
          <Button variant="primary" className="w-full" disabled={!name || createProject.isPending} onClick={handleCreate}>
            {createProject.isPending ? "Cadastrando…" : "Cadastrar sistema"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
