


- [Transições entre estados](#transições-entre-estados)
  - [Máquina finita simples](#máquina-finita-simples)
    - [Transições-chave entre estados:](#transições-chave-entre-estados)
  - [Máquina finita expandida](#máquina-finita-expandida)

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

#### Transições-chave entre estados:

- Fluxo direto normal: CRIADO → PLANEJADO → AGENDADO → EM_TRANSPORTE → ENTREGUE
- Suporte para reagendamento: 
- De `AGENDADO` volta para PLANEJADO (comum para ajuste de planos). 
- De `EM_TRANSPORTE` de volta para AGENDADO (ex.: atrasos, mudanças de rota).
- Os caminhos de cancelamento levam a um estado terminal ([*]).
- Revisões menores podem retroceder mais cedo no processo.

Esse projeto mantém a máquina de estados organizada, ao mesmo tempo que permite flexibilidade para mudanças logísticas do mundo real, como o reagendamento.

Para efeito de implementação, será seguido este projeto de máquina, haja vista que o mesmo está em conformidade com a especificação original. Entretanto, na próxima seção, investiga-se uma versão expandida que cobre mais casos reais de transição.

### Máquina finita expandida

Baeado no projeto anterior, considere agora a seguinte máquina:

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

Summary of New States & Logic

- `RECUSADA`: Customer explicitly rejects the delivery.
- `DANIFICADA`: Package arrives or is found damaged (can occur in transit or at delivery).
- `PERDIDA`: Package goes missing during transport.
- `EM_INSPECAO`: Assessment after damage is reported.
- `BUSCA`: Active recovery attempt for lost packages.

Key Design Decisions:

- Clear separation between in-transit failures (PERDIDA, DANIFICADA) and delivery-time failures (RECUSADA, DANIFICADA at delivery).
- Recovery paths are preserved (rescheduling, retrying, inspection).
- Terminal paths lead to RETORNADA or direct cancellation/claim.

This design maintains the original flow while properly handling failed deliveries with realistic recovery loops, which is essential for a shipping order application.
