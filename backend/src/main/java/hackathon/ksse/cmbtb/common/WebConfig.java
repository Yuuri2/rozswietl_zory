package hackathon.ksse.cmbtb.common;

import java.util.List;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import hackathon.ksse.cmbtb.admin.AdminTokenResolver;
/**
 * Parametr {@link CurrentPlayer} w kontrolerach oraz dane statyczne (R22): {@code /data/**} z
 * {@code classpath:/data/} (siatka heksów, Żorki), {@code /photos/**} z {@code classpath:/photos/}.
 * Zbudowany frontend leży w {@code classpath:/static/} (Dockerfile) i jest serwowany domyślnie.
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

	private final CurrentPlayerResolver currentPlayerResolver;
	private final AdminTokenResolver adminTokenResolver;

	public WebConfig(CurrentPlayerResolver currentPlayerResolver, AdminTokenResolver adminTokenResolver) {
		this.currentPlayerResolver = currentPlayerResolver;
		this.adminTokenResolver = adminTokenResolver;
	}

	@Override
	public void addArgumentResolvers(List<HandlerMethodArgumentResolver> resolvers) {
		resolvers.add(currentPlayerResolver);
		resolvers.add(adminTokenResolver);
	}

	@Override
	public void addResourceHandlers(ResourceHandlerRegistry registry) {
		registry.addResourceHandler("/data/**").addResourceLocations("classpath:/data/");
		registry.addResourceHandler("/photos/**").addResourceLocations("classpath:/photos/");
	}
}
