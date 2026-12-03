<#import "template.ftl" as layout>
<@layout.registrationLayout displayMessage=!messagesPerField.existsError('username','password') displayInfo=false; section>
  <#if section = "header">
    Iniciar sesión
  <#elseif section = "form">
    <aside class="mentor-brand" aria-label="Mentor">
      <div class="mentor-brand-top">
        <div class="mentor-logo"><img src="${url.resourcesPath}/img/mentor.svg" alt="" width="38" height="38"/><div><strong>Mentor</strong><span>Enseñar también es aprender</span></div></div>
        <a class="mentor-home" href="${properties.mentorLandingUrl}">Volver al inicio</a>
      </div>
      <div class="mentor-intro"><h2>Aprende con compañeros verificados</h2><p>Reserva tutorías, paga de forma segura y libera el pago solo cuando la sesión termina.</p></div>
    </aside>
    <p class="mentor-description">Ingresa con tu correo institucional para continuar.</p>
    <#if realm.password>
      <form id="kc-form-login" action="${url.loginAction}" method="post">
        <#if !usernameHidden??>
          <div class="mentor-field">
            <label for="username">CORREO INSTITUCIONAL</label>
            <input id="username" name="username" value="${(login.username!'')}" type="text" autocomplete="username" autofocus
              placeholder="usuario@uce.edu.ec" aria-invalid="${messagesPerField.existsError('username','password')?c}"/>
          </div>
        </#if>
        <div class="mentor-field">
          <label for="password">CONTRASEÑA</label>
          <div class="mentor-password">
            <input id="password" name="password" type="password" autocomplete="current-password"
              aria-invalid="${messagesPerField.existsError('username','password')?c}"/>
            <button type="button" aria-label="${msg('showPassword')}" aria-controls="password" data-password-toggle
              data-icon-show="${properties.kcFormPasswordVisibilityIconShow!}" data-icon-hide="${properties.kcFormPasswordVisibilityIconHide!}"
              data-label-show="${msg('showPassword')}" data-label-hide="${msg('hidePassword')}"><i class="${properties.kcFormPasswordVisibilityIconShow!}" aria-hidden="true"></i></button>
          </div>
        </div>
        <#if messagesPerField.existsError('username','password')>
          <p id="input-error" class="mentor-error" role="alert">${kcSanitize(messagesPerField.getFirstError('username','password'))?no_esc}</p>
        </#if>
        <div class="mentor-options">
          <#if realm.rememberMe && !usernameHidden??><label><input id="rememberMe" name="rememberMe" type="checkbox" <#if login.rememberMe??>checked</#if>/> ${msg('rememberMe')}</label></#if>
          <#if realm.resetPasswordAllowed><a href="${url.loginResetCredentialsUrl}">${msg('doForgotPassword')}</a></#if>
        </div>
        <input type="hidden" name="credentialId" <#if auth.selectedCredential?has_content>value="${auth.selectedCredential}"</#if>/>
        <input id="kc-login" name="login" type="submit" value="Iniciar sesión con cuenta UCE"/>
      </form>
    </#if>
    <p class="mentor-register">¿No tienes cuenta? <a href="${properties.mentorAppUrl}/register">Regístrate aquí</a></p>
    <script type="module" src="${url.resourcesPath}/js/passwordVisibility.js"></script>
  </#if>
</@layout.registrationLayout>
