using DocuFlow.Domain;
using Microsoft.AspNetCore.Identity;

namespace DocuFlow.Infrastructure.Identity;

public class AppUser : IdentityUser<Guid>
{
    public string Nome { get; set; } = string.Empty;
    public Perfil Perfil { get; set; } = Perfil.Atendimento;
    public bool Ativo { get; set; } = true;
    public DateTimeOffset CriadoEm { get; set; }
}
