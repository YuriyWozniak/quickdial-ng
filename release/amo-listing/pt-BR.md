# Portuguese (Brazil)

## Summary

```
Uma discagem rápida para a nova aba, feita com os seus próprios favoritos. Capturas, ícones de sites ou imagens suas, pastas, temas. Fiz para mim, porque queria que o Quick Dial iniciasse mais rápido. Nada é coletado.
```

## Description

```markdown
Esta é a página de nova aba que eu uso todos os dias. Uma grade de blocos, nada mais, e cada bloco é um dos meus favoritos.

Antes eu usava o [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/), do MatMoul, e gostava dele. Aí os blocos foram se acumulando e o Firefox começou a iniciar mais devagar. Foi o suficiente para eu fazer um fork e refazer o jeito de guardar as imagens. No meu próprio perfil, 10,5 MB de imagens caíram para cerca de 1,5 MB, e o Firefox inicia mais rápido. Eu devia ter parado por aí. Não parei, então agora tem temas, ícones de sites e uma discagem rápida que sabe se passar pela área de trabalho de um computador.

**Como funciona**

Existe uma pasta de favoritos chamada “Quick Dial”. Tudo o que você coloca nela aparece como um bloco. Uma subpasta vira um bloco de pasta. São favoritos comuns, então o Firefox Sync leva tudo sozinho para os seus outros computadores (só as imagens ficam onde foram feitas). E sim, dá para adicionar, editar, arrastar e excluir blocos na própria página, sem abrir o gerenciador de favoritos.

**Imagens**

Um bloco pode mostrar uma captura do site do jeito que você o vê, com login e tudo. Não gosta de capturas? Use o ícone do próprio site. Site sem ícone ganha uma letra. Há também três conjuntos de ícones livres, baixados só se você pedir. Ou simplesmente cole, arraste ou envie qualquer imagem sua.

**Aparência**

Quase tudo pode ser mudado. Linhas e colunas, formato dos blocos, margens, títulos, o fundo. As linhas da grade também, se você quiser ver as células, o tempo todo ou só enquanto arrasta um bloco. Se isso parece trabalho, escolha um tema e pronto. Clássico se parece com o Quick Dial original. Anori e Crepúsculo têm blocos de vidro. Ameixa é para uma grade grande com os sites em grupos. Área de trabalho, PC retrô e Retrô mono deixam tudo com cara de área de trabalho com ícones. Montou um visual que você gosta? Salve como um tema seu, ou exporte para um arquivo .json e dê para alguém.

**O que não tem**

Não tem conta. Não tem nuvem. Não tem anúncios nem serviços de favicon. Nada é coletado e nada é enviado para lugar nenhum, suas configurações e imagens ficam no seu perfil do Firefox. Se precisar delas em outro PC, “Exportar backup” põe tudo em um arquivo só. Está vindo do Quick Dial? Clique com o botão direito na página, escolha “Importar do Quick Dial…” e os seus blocos chegam como estavam.

**Uma coisa para saber**

O Quick Dial NG também se define como página inicial, para você ver os blocos assim que o Firefox abre. O Firefox vai perguntar uma vez se tudo bem. Mudou de ideia depois? Configurações do Firefox › Início.

**Permissões**

Ele pede algumas, e aqui está para que serve cada uma.

- Favoritos. Os blocos são favoritos.
- Acesso a todos os sites. Necessário para capturar a imagem de um site, ler o título e buscar o ícone. Os conjuntos de ícones vêm das versões publicadas deste projeto no GitHub, e só quando você baixa um.
- Abas. Uma captura abre o site em uma aba em segundo plano e depois a fecha. O botão da barra de ferramentas também abre a discagem rápida ou as configurações.
- Menus. Os menus do botão direito na página e no botão da barra de ferramentas.
- Armazenamento. Configurações, temas e imagens precisam morar em algum lugar.

Funciona no Firefox 140 ou mais recente, só no computador. Fala 12 idiomas, entre eles ucraniano, croata, alemão e polonês, e segue o idioma do Firefox, a menos que você escolha outro nas configurações.

Eu faço isso sozinho. O código é aberto (MPL 2.0). Se algo estiver quebrado ou faltando, me conte no [GitHub](https://github.com/YuriyWozniak/quickdial-ng/issues). Eu leio tudo.
```

## Screenshots

| File | Caption |
|---|---|
| `dial-desktop.png` | A discagem rápida como área de trabalho: ícones com nome sobre o seu papel de parede, em colunas nas bordas, com pastas. |
| `dial-zones.png` | Uma grade grande com os sites agrupados nos cantos e espaço entre os grupos. |
| `dial-categories.png` | Por categoria: em cada grupo, os preferidos são blocos e o resto fica em pastas. |
| `dial-folder.png` | Uma pasta aberta, com o bloco Voltar. |
| `dial-anori.png` | A discagem rápida de sempre no tema integrado Anori: blocos de vidro e títulos sobre as imagens. |
| `settings.png` | Configurações › Temas: veja a prévia de um tema, aplique, ou salve, exporte e importe o seu. As configurações seguem o modo claro ou escuro do Firefox. |
| `properties.png` | Propriedades do favorito: o bloco como ele aparece, com a imagem da página, o ícone do site, um ícone de um conjunto ou uma imagem sua. |
