package hackathon.ksse.cmbtb.contract;

import java.util.UUID;

/** Skrót gildii w {@link Me} i {@link TerritoryHex}. */
public record GuildRef(UUID id, String name, String color) {}
