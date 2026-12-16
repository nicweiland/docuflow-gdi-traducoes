namespace DocuFlow.Domain;

public class PedidoTraducao
{
    private PedidoTraducao()
    {
    }

    public Guid Id { get; private set; }
    public string Numero { get; private set; } = string.Empty;
    public TipoPedido Tipo { get; private set; }
    public Guid ClienteId { get; private set; }
    public Guid? ProcessoId { get; private set; }
    public string Descricao { get; private set; } = string.Empty;
    public string? Idioma { get; private set; }
    public SentidoTraducao? Sentido { get; private set; }
    public int Paginas { get; private set; }
    public bool Juramentada { get; private set; }
    public DateOnly PrazoEntrega { get; private set; }
    public decimal Valor { get; private set; }
    public StatusPedido Status { get; private set; } = StatusPedido.Orcamento;
    public DateTimeOffset AtualizadoEm { get; private set; }

    public static PedidoTraducao CriarProposta(
        string numero,
        TipoPedido tipo,
        Guid clienteId,
        Guid? processoId,
        string descricao,
        string? idioma,
        SentidoTraducao? sentido,
        int paginas,
        bool juramentada,
        DateOnly prazoEntrega,
        decimal valor,
        DateTimeOffset agora)
    {
        descricao = descricao.Trim();

        if (descricao.Length is 0 or > 200)
        {
            throw new DomainException("Descrição é obrigatória e deve ter até 200 caracteres.");
        }

        if (paginas < 1)
        {
            throw new DomainException("Informe ao menos uma página ou documento.");
        }

        if (valor < 0)
        {
            throw new DomainException("O valor não pode ser negativo.");
        }

        return new PedidoTraducao
        {
            Id = Guid.CreateVersion7(),
            Numero = numero,
            Tipo = tipo,
            ClienteId = clienteId,
            ProcessoId = processoId,
            Descricao = descricao,
            Idioma = idioma,
            Sentido = sentido,
            Paginas = paginas,
            Juramentada = juramentada,
            PrazoEntrega = prazoEntrega,
            Valor = valor,
            AtualizadoEm = agora,
        };
    }

    public bool Avancar(DateTimeOffset agora)
    {
        if (Status == StatusPedido.Concluido)
        {
            return false;
        }

        Status = (StatusPedido)((int)Status + 1);
        AtualizadoEm = agora;
        return true;
    }

    public void DefinirStatus(StatusPedido status, DateTimeOffset agora)
    {
        Status = status;
        AtualizadoEm = agora;
    }
}
