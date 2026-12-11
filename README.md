# No Controle | Claude Mod

Mod do Claude Code que mantém uma faixa colorida sobre o prompt com o que importa para não ser pego de surpresa:

```
5h ▰▰▰▰▱ 78% (3h12m) │ 7d ▰▰▰▱▱ 54% (4d6h) │ 🔥 cache 4 min (5m) │ Sonnet 5.5 effort medium ↑120k ↓8k
```

| Trecho | Cor | Significado |
|---|---|---|
| `5h` | dourado, em negrito | Cota **restante** na janela de 5 horas, com o tempo até o reset. É o destaque da faixa. |
| `7d` | dourado, mais discreto | Cota restante na janela de 7 dias. |
| `🔥 cache 4 min (5m)` | verde | Cache de prompt quente: tempo até expirar e TTL (`5m` ou `1h`). `❄ cache frio` (apagado) = expirou. |
| `Sonnet 5.5`, `effort medium` | azul-claro | Modelo e effort da conversa principal, como a última requisição os usou. |
| `↑120k ↓8k` | azul-claro | `↑` tokens de entrada da última resposta (contexto); `↓` tokens de saída somados na sessão. |

As janelas de limite só aparecem em contas de assinatura, depois da primeira resposta da sessão. O modelo aparece logo na largada; effort e `↓` aparecem a partir da primeira requisição depois que o mod carrega (o Claude Code não expõe o effort antes disso).

Tudo é calculado localmente com dados do próprio Claude Code (sem rede, sem token). A contagem regressiva atualiza a cada segundo, **sem custo de tokens**: não é uma requisição ao modelo.

## Instalação

Requer Claude Code com suporte a mods (hooks `modules`). No prompt de uma sessão:

```
/plugin install no-controle --marketplace VolatusLab/no-controle-claude-mod
```

Ou pelo shell:

```
claude plugin install no-controle --marketplace VolatusLab/no-controle-claude-mod
```

Aceite adicionar o marketplace (`y`) e escolha o escopo. A linha aparece a partir da próxima sessão.

## Uso

Não há comando nem configuração: a faixa atualiza sozinha. Ela some enquanto uma pesquisa de satisfação ocupa o espaço e se recolhe com o atalho de recolher a faixa do Claude Code.

## Desenvolvimento

```
claude --plugin-dir <caminho-do-clone>
claude plugin validate <caminho-do-clone>
```

O código é um único módulo, `hooks/register.ts`.

## Licença

[MIT](LICENSE)
