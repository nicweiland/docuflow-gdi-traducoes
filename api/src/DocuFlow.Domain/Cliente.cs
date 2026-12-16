namespace DocuFlow.Domain;

public class Cliente
{
    private readonly List<Processo> _processos = [];

    private Cliente()
    {
    }

    public Guid Id { get; private set; }
    public string Nome { get; private set; } = string.Empty;
    public string Telefone { get; private set; } = string.Empty;
    public string? Email { get; private set; }
    public bool ConsentimentoContato { get; private set; }
    public DateTimeOffset? ConsentimentoEm { get; private set; }
    public DateTimeOffset CriadoEm { get; private set; }

    public IReadOnlyCollection<Processo> Processos => _processos;

    public static Cliente Cadastrar(string nome, string telefone, string? email, bool consentimentoContato, DateTimeOffset agora)
    {
        nome = nome.Trim();
        telefone = telefone.Trim();

        if (nome.Length is 0 or > 80)
        {
            throw new DomainException("Nome é obrigatório e deve ter até 80 caracteres.");
        }

        if (telefone.Count(char.IsDigit) < 10)
        {
            throw new DomainException("Telefone deve ter DDD e número.");
        }

        return new Cliente
        {
            Id = Guid.CreateVersion7(),
            Nome = nome,
            Telefone = telefone,
            Email = string.IsNullOrWhiteSpace(email) ? null : email.Trim(),
            ConsentimentoContato = consentimentoContato,
            ConsentimentoEm = consentimentoContato ? agora : null,
            CriadoEm = agora,
        };
    }
}
