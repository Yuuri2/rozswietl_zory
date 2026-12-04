package hackathon.ksse.cmbtb.common;

import java.util.List;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Parametr {@link CurrentPlayer} w kontrolerach oraz dane statyczne (R22): {@code /data/**} z
 * {@code classpath:/data/} (siatka heksów, Żorki), {@code /photos/**} z {@code classpath:/photos/}.
 * Zbudowany frontend leży w {@code classpath:/static/} (Dockerfile) i jest serwowany domyślnie.
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

	private final CurrentPlayerResolver currentPlayerResolver;

	public WebConfig(CurrentPlayerResolver currentPlayerResolver) {
		this.currentPlayerResolver = currentPlayerResolver;
	}

	@Override
	public void addArgumentResolvers(List<HandlerMethodArgumentResolver> resolvers) {
		resolvers.add(currentPlayerResolver);
	}

	@Override
	public void addResourceHandlers(ResourceHandlerRegistry registry) {
		registry.addResourceHandler("/data/**").addResourceLocations("classpath:/data/");
		registry.addResourceHandler("/photos/**").addResourceLocations("classpath:/photos/");
	}
}
