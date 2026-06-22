# Sistema de Gestão de Ordens de Venda (`ovgs-platform-suzano`) | Regras de Negócio

## Conteúdo

- [Sistema de Gestão de Ordens de Venda (`ovgs-platform-suzano`) | Regras de Negócio](#sistema-de-gestão-de-ordens-de-venda-ovgs-platform-suzano--regras-de-negócio)
  - [Conteúdo](#conteúdo)
  - [Introdução](#introdução)
  - [Transições entre estados](#transições-entre-estados)
    - [Máquina finita simples](#máquina-finita-simples)
      - [Transições-chave entre estados](#transições-chave-entre-estados)
    - [Máquina finita expandida](#máquina-finita-expandida)
      - [Transições entre novos estados](#transições-entre-novos-estados)
      - [Considerações de expansão](#considerações-de-expansão)
  - [Esse design mantém o fluxo original e, ao mesmo tempo, trata adequadamente as entregas com falha com ciclos de recuperação realistas, o que é essencial para uma aplicação de pedido de remessa.](#esse-design-mantém-o-fluxo-original-e-ao-mesmo-tempo-trata-adequadamente-as-entregas-com-falha-com-ciclos-de-recuperação-realistas-o-que-é-essencial-para-uma-aplicação-de-pedido-de-remessa)
  - [O que deseja fazer?](#o-que-deseja-fazer)

## Introdução

Aqui exploram-se os elementos que compõem as regras de negócios a serem incorporadas na implementação da plataforma.

## Transições entre estados

### Máquina finita simples

No que tange a transição de estados para uma ordem de venda, segue abaixo uma representação das mesmas através de uma máquina finita de estados:

```mermaid
stateDiagram-v2
    [*] --> CRIADO : Ordem criada

    CRIADO --> PLANEJADO : Planeja a ordem
    CRIADO --> [*] : Cancelaa

    PLANEJADO --> AGENDADO : Agenda retirada ou entrega
    PLANEJADO --> CRIADO : Revisa detalhes
    PLANEJADO --> [*] : Cancelaa

    AGENDADO --> EM_TRANSPORTE : Inicia o transporte
    AGENDADO --> PLANEJADO : Reagenda
    AGENDADO --> CRIADO : Revisão profunda / Cancelaa

    EM_TRANSPORTE --> ENTREGUE : Finaliza a entrega
    EM_TRANSPORTE --> AGENDADO : Atraso / Reagenda rota
    EM_TRANSPORTE --> [*] : Perdida / Cancelaada

    ENTREGUE --> [*]

    note right of AGENDADO
        Reagendamento permitido:
        - Retorna para PLANEJADO para reparametrização da ordem
        - Possible tratamento de atrasos em EM_TRANSPORTE
    end note
```

onde:

- `CRIADO`: Estado inicial após o envio do pedido de envio.
- `PLANEJADO`: Recursos estão alocados, rota está sendo preparada.
- `AGENDADO`: São confirmados prazos específicos de coleta/entrega e transportadoras.
- `EM_TRANSPORTE`: A remessa está em movimento ativo.
- `ENTREGUE`: Estado final de sucesso.

#### Transições-chave entre estados

- Fluxo direto normal: CRIADO → PLANEJADO → AGENDADO → EM_TRANSPORTE → ENTREGUE
- Suporte para reagendamento: 
- De `AGENDADO` volta para PLANEJADO (comum para ajuste de planos). 
- De `EM_TRANSPORTE` de volta para AGENDADO (ex.: atrasos, mudanças de rota).
- Os caminhos de cancelamento levam a um estado terminal ([*]).
- Revisões menores podem retroceder mais cedo no processo.

Esse projeto mantém a máquina de estados organizada, ao mesmo tempo que permite flexibilidade para mudanças logísticas do mundo real, como o reagendamento.

Para efeito de implementação, será seguido este projeto de máquina, haja vista que o mesmo está em conformidade com a especificação original. Entretanto, na próxima seção, investiga-se uma versão expandida que cobre mais casos reais de transição.

### Máquina finita expandida

Baeado no projeto anterior, considere agora a seguinte máquina de estados:

```mermaid
stateDiagram-v2
    [*] --> CREATED : Ordem criada

    CREATED --> PLANEJADA : Plnaja envio
    CREATED --> [*] : Cancela

    PLANEJADA --> AGENDADA : Agenda envio
    PLANEJADA --> CREATED : Revisa detalhes
    PLANEJADA --> [*] : Cancela

    AGENDADA --> EM_TRANSPORTE : Inicia transporte
    AGENDADA --> PLANEJADA : Reagenda
    AGENDADA --> [*] : Cancela

    EM_TRANSPORTE --> ENTREGUE : Entrega bem-sucedida
    EM_TRANSPORTE --> ENTREGA_FALHOU : Entrega falhou
    EM_TRANSPORTE --> PERDIDA : Pacote perdido
    EM_TRANSPORTE --> DANIFICADA : Pacote perdido em trânsito
    EM_TRANSPORTE --> AGENDADA : Atraso / Reagendamento
    EM_TRANSPORTE --> [*] : Cancelled

    ENTREGA_FALHOU --> AGENDADA : Tenta reagendamento
    ENTREGA_FALHOU --> RECUSADA : Cliente recusa
    ENTREGA_FALHOU --> DANIFICADA : Danos na entrega
    ENTREGA_FALHOU --> EM_TRANSPORTE : Tentativa de transporte
    ENTREGA_FALHOU --> [*] : Cancela / Abandona

    RECUSADA --> RETORNADA : Inicia devolução
    RECUSADA --> AGENDADA : Tenta novamente devolução

    DANIFICADA --> EM_INSPECAO : Verifica danos
    DANIFICADA --> RETORNADA : Retorna ao remetente
    DANIFICADA --> [*] : Aceita / Descarta

    PERDIDA --> BUSCA : Encontra pacote
    PERDIDA --> RETORNADA : Considerado perdida → Processo completado com falha
    PERDIDA --> [*] : Processo completado com falha

    EM_INSPECAO --> ENTREGUE : Reparado / Aceitável
    EM_INSPECAO --> RETORNADA : Irreparável
    EM_INSPECAO --> [*] : 

    BUSCA --> EM_TRANSPORTE : Pacote encontrado
    BUSCA --> PERDIDA : Ainda perdido

    ENTREGUE --> [*]

    RETORNADA --> [*] : Processo completado com falha

    note right of ENTREGA_FALHOU
        Motivos de falha na entrega:
        • Endereço errado
        • Destinatário não disponível
        • Recusa do destinatário
        • Pacote danificado na chegada
    end note

    note right of EM_TRANSPORTE
        Estados de problemas durante transporte:
        • PERDIDA
        • DANIFICADA
    end note

    note right of AGENDADA
        Reagendamento é possível dos seguintes estados:
        • AGENDADA
        • EM_TRANSPORTE
        • ENTREGA_FALHOU
        • RECUSADA
    end note
```

#### Transições entre novos estados

Perceba que agoa existem novos estados que cobrem outras possiveis ramificações representando comportamentos adversos, que melhor representam um fluxo real de entrega de uma encomenda associada a uma ordem de venda.

No que tange à transições entre esses novos estados, segue uma descrição dos mesmos:

- `RECUSADA`: O cliente rejeita explicitamente a entrega.
- `DANIFICADA`: O pacote chega ou é encontrado danificado (pode ocorrer durante o transporte ou na entrega).
- `PERDIDA`: Pacote desaparece durante o transporte.
- `EM_INSPECAO`: Avaliação após comunicação de danos.
- `BUSCA`: Tentativa de recuperação ativa de pacotes perdidos.

#### Considerações de expansão

- Separação clara entre falhas em trânsito (`PERDIDA`, `DANIFICADA`) e falhas no prazo de entrega (`RECUSADA`, `DANIFICADA` na entrega).
- Os caminhos de recuperação são preservados (reagendamento, nova tentativa, inspeção).
- Os caminhos do terminal levam à `RETORNADA` ou cancelamento/reclamação direta.

Esse design mantém o fluxo original e, ao mesmo tempo, trata adequadamente as entregas com falha com ciclos de recuperação realistas, o que é essencial para uma aplicação de pedido de remessa.
---

## O que deseja fazer?

- [Voltar ao topo](#conteúdo)
- [Voltar para a raíz](../../../README.md)