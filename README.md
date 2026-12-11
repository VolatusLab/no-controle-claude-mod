# No Controle | Claude Mod

Mod do Claude Code que mantém uma linha sob o prompt com o que importa para não ser pego de surpresa:

```
5h ▰▰▰▰▱ 78% (3h12m) │ 7d ▰▰▰▱▱ 54% (4d6h) │ 🔥 cache 4 min (5m)
```

| Trecho | Significado |
|---|---|
| `5h` / `7d` | Cota **restante** nas janelas de 5 horas e 7 dias, com o tempo até o reset entre parênteses. |
| `🔥 cache 4 min (5m)` | O cache de prompt está quente: tempo até expirar e o TTL (`5m` ou `1h`). |
| `❄ cache frio` | O cache expirou; a próxima requisição reenvia o contexto inteiro. |

As janelas de limite só aparecem em contas de assinatura, depois da primeira resposta da sessão. O mod usa apenas dados do próprio Claude Code: sem rede, sem token, sem arquivos externos.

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

Não há comando nem configuração: a linha atualiza sozinha (a contagem do cache a cada segundo).

## Desenvolvimento

```
claude --plugin-dir <caminho-do-clone>
claude plugin validate <caminho-do-clone>
```

O código é um único módulo, `hooks/register.ts`.

## Licença

[MIT](LICENSE)
