namespace DocuFlow.Domain;

public class EventoProcesso
{
    private EventoProcesso()
    {
    }

    public Guid Id { get; private set; }
    public Guid ProcessoId { get; private set; }
    public string Texto { get; private set; } = string.Empty;
    public AutorEvento Autor { get; private set; }
    public DateTimeOffset Quando { get; private set; }

    internal static EventoProcesso Criar(Guid processoId, string texto, AutorEvento autor, DateTimeOffset agora) => new()
    {
        Id = Guid.CreateVersion7(),
        ProcessoId = processoId,
        Texto = texto,
        Autor = autor,
        Quando = agora,
    };
}
