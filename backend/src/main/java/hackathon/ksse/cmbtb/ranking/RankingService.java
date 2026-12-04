package hackathon.ksse.cmbtb.ranking;

import java.util.List;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import hackathon.ksse.cmbtb.common.GameProperties;
import hackathon.ksse.cmbtb.common.IncomeSettler;
import hackathon.ksse.cmbtb.contract.Ranking;
import hackathon.ksse.cmbtb.contract.RankingGuild;
import hackathon.ksse.cmbtb.contract.RankingPlayer;

/** Ranking (R18): top graczy po sumie, top gildii po heksach (remis: suma punktów członków). */
@Service
public class RankingService {

	private final JdbcClient jdbc;
	private final IncomeSettler incomeSettler;
	private final GameProperties.Ranking rules;

	public RankingService(JdbcClient jdbc, IncomeSettler incomeSettler, GameProperties game) {
		this.jdbc = jdbc;
		this.incomeSettler = incomeSettler;
		this.rules = game.ranking();
	}

	public Ranking ranking() {
		// Przychód z heksów jest leniwy (R11): przed liczeniem sum trzeba go rozliczyć.
		incomeSettler.settleAll();
		return new Ranking(players(), guilds());
	}

	private List<RankingPlayer> players() {
		return jdbc.sql("""
				select p.nick, p.total, g.name as guild_name
				from players p left join guilds g on g.id = p.guild_id
				order by p.total desc, p.nick
				limit :limit
				""")
				.param("limit", rules.topPlayers())
				.query((rs, n) -> new RankingPlayer(rs.getString("nick"), rs.getDouble("total"), rs.getString("guild_name")))
				.list();
	}

	private List<RankingGuild> guilds() {
		return jdbc.sql("""
				select g.name, g.color,
				       coalesce(sum(h.hexes), 0)::int as hex_count,
				       coalesce(sum(p.total), 0) as total
				from guilds g
				join players p on p.guild_id = g.id
				left join (select owner_id, count(*) as hexes from owned_hexes group by owner_id) h on h.owner_id = p.id
				group by g.id, g.name, g.color
				order by hex_count desc, total desc, g.name
				limit :limit
				""")
				.param("limit", rules.topGuilds())
				.query((rs, n) -> new RankingGuild(rs.getString("name"), rs.getString("color"), rs.getInt("hex_count"),
						rs.getDouble("total")))
				.list();
	}
}
