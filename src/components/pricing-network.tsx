import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatBRL } from "@/lib/format";
import { CircleDollarSign } from "lucide-react";

export type NetworkPricingRow = {
  id: string;
  name: string;
  active: boolean;
  basePrice: number;
  platformFeePct: number;
  ruleCount: number;
  specialDateCount: number;
  weeklyRevenue: number;
};

export function PricingNetwork({
  rows,
  avgBasePrice,
  minPrice,
  maxPrice,
  weeklyTotal,
}: {
  rows: NetworkPricingRow[];
  avgBasePrice: number;
  minPrice: number;
  maxPrice: number;
  weeklyTotal: number;
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Preço base médio</p>
            <p className="text-2xl font-bold">{formatBRL(avgBasePrice)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Faixa de preços</p>
            <p className="text-2xl font-bold">
              {formatBRL(minPrice)} – {formatBRL(maxPrice)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">
              Receita da rede (7 dias)
            </p>
            <p className="text-2xl font-bold">{formatBRL(weeklyTotal)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Estabelecimentos</p>
            <p className="text-2xl font-bold">
              {rows.filter((r) => r.active).length}
              <span className="text-sm font-normal text-muted-foreground">
                {" "}
                / {rows.length} ativos
              </span>
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CircleDollarSign className="h-4 w-4 text-primary" /> Preços por
            estabelecimento
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Estabelecimento</TableHead>
                  <TableHead className="text-right">Preço base</TableHead>
                  <TableHead className="text-right">Taxa plataforma</TableHead>
                  <TableHead className="text-right">Regras</TableHead>
                  <TableHead className="text-right">Datas especiais</TableHead>
                  <TableHead className="text-right">Receita (7d)</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <Link
                        href={`/master/${r.id}`}
                        className="font-medium hover:underline"
                      >
                        {r.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right">
                      {formatBRL(r.basePrice)}
                    </TableCell>
                    <TableCell className="text-right">
                      {r.platformFeePct}%
                    </TableCell>
                    <TableCell className="text-right">{r.ruleCount}</TableCell>
                    <TableCell className="text-right">
                      {r.specialDateCount}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatBRL(r.weeklyRevenue)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={r.active ? "default" : "outline"}>
                        {r.active ? "Ativo" : "Inativo"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
