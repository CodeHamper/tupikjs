interface AuthorCardProps {
  readonly name: string;
  readonly role: string;
  readonly bio: string;
  readonly email: string;
}

/** Who wrote the post, with a mail link to the author. */
export function AuthorCard({ name, role, bio, email }: AuthorCardProps) {
  return (
    <section class="card card-muted card-compact" aria-labelledby="author-heading">
      <div class="card-body stack stack-sm">
        <p class="text-sm text-muted">Written by</p>
        <div class="person">
          <span class="avatar">{name.slice(0, 1)}</span>
          <span>
            <h2 class="person-name block" id="author-heading">
              {name}
            </h2>
            <span class="person-meta block">{role}</span>
          </span>
        </div>
        <p class="text-sm">{bio}</p>
        <div>
          <a class="btn btn-soft btn-sm" href={'mailto:' + email}>
            Email {name.split(' ')[0]}
          </a>
        </div>
      </div>
    </section>
  );
}
