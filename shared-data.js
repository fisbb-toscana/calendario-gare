/* =====================================================
   FUNZIONI CONDIVISE - CALENDARIO E VISTA PERSONALE
===================================================== */

function normalizeSharedSearch(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function getSeasonFromDateShared(value) {
  if (!value) {
    return null;
  }

  let year;
  let month;

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      return null;
    }

    year = value.getFullYear();
    month = value.getMonth();
  } else {
    const parts = String(value)
      .trim()
      .split("-");

    if (parts.length !== 3) {
      return null;
    }

    year = Number(parts[0]);
    month = Number(parts[1]) - 1;

    if (
      !Number.isInteger(year) ||
      !Number.isInteger(month) ||
      month < 0 ||
      month > 11
    ) {
      return null;
    }
  }

  return month >= 8
    ? `${year}-${year + 1}`
    : `${year - 1}-${year}`;
}

function getEventSeasonShared(event) {
  if (!event) {
    return null;
  }

  return getSeasonFromDateShared(
    event.end_date || event.start
  );
}

function getPlayerDisplayNameShared(player) {
  if (!player) {
    return "";
  }

  return (
    player.nome_visualizzato ||
    `${player.nome || ""} ${player.cognome || ""}`.trim() ||
    player.codice_tessera ||
    player.id ||
    ""
  );
}

function getInitialPlayerCategory(player) {
  if (!player) {
    return "";
  }

  if (player.categorie) {
    return player.categorie.iniziale || "";
  }

  /* Compatibilita con il vecchio giocatori.json */
  return player.categoria || "";
}

function getPlayerCategoryForSeasonShared(
  player,
  season
) {
  if (!player) {
    return "";
  }

  /*
    Compatibilita con il vecchio modello:
    { "categoria": "Prima" }
  */
  if (!player.categorie) {
    return player.categoria || "";
  }

  let category =
    player.categorie.iniziale || "";

  if (!season) {
    return category;
  }

  const targetYear = Number(
    String(season).split("-")[0]
  );

  if (!Number.isFinite(targetYear)) {
    return category;
  }

  const changes = Object.entries(
    player.categorie
  )
    .filter(([key]) =>
      key !== "iniziale"
    )
    .map(([key, value]) => ({
      season: key,
      year: Number(
        String(key).split("-")[0]
      ),
      category: value
    }))
    .filter(item =>
      Number.isFinite(item.year)
    )
    .sort((a, b) =>
      a.year - b.year
    );

  for (const change of changes) {
    if (change.year <= targetYear) {
      category = change.category;
    } else {
      break;
    }
  }

  return category;
}

function getCurrentPlayerCategoryShared(player) {
  const season =
    getSeasonFromDateShared(new Date());

  return getPlayerCategoryForSeasonShared(
    player,
    season
  );
}

function getClubByIdShared(
  clubsById,
  clubId
) {
  if (!clubId || !clubsById) {
    return null;
  }

  return clubsById.get(
    String(clubId)
  ) || null;
}

function getClubNameShared(
  clubsById,
  clubId
) {
  const club =
    getClubByIdShared(
      clubsById,
      clubId
    );

  return getClubDisplayNameShared(
    club
  );
}

function buildWinnerTextShared(
  winnerGroups
) {
  return (winnerGroups || [])
    .map(group => {
      const playersText =
        (group.giocatori || [])
          .map(player => {
            const name =
              player.nome || "";

            if (!name) {
              return "";
            }

            const category =
              getCategoryShortLabelShared(
                player.categoria
              );

            return category
              ? `${name} (${category})`
              : name;
          })
          .filter(Boolean)
          .join(" - ");

      if (!playersText) {
        return "";
      }

      return group.titolo
        ? `${group.titolo}: ${playersText}`
        : playersText;
    })
    .filter(Boolean)
    .join("\n");
}


function escapeSharedHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function syncWinnerText() {
  const textarea =
    document.getElementById(
      "editVincitore"
    );

  if (!textarea) {
    return;
  }

  textarea.value =
    buildWinnerTextShared(
      collectWinnerGroups()
    );
}

function getCategoryShortLabelShared(
  category
) {
  const value =
    String(category || "")
      .trim()
      .toLowerCase();

  const map = {
    "nazionale pro": "NP",
    "nazionale": "N",
    "master": "M",
    "prima": "1",
    "seconda": "2",
    "terza": "3",
    "junior": "J",
    "senior": "S"
  };

  return map[value] || category || "";
}

function getClubDisplayNameShared(club) {
  if (!club) {
    return "";
  }

  const name =
    String(club.denominazione || "")
      .trim();

  const province =
    String(club.provincia || "")
      .trim()
      .toUpperCase();

  if (!name) {
    return "";
  }

  if (!province) {
    return name;
  }

  return `${name} (${province})`;
}
