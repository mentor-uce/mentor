package com.mentor.auth.application;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/** Validated signup input. Passwords are transient and never part of a profile. */
public record RegistrationCommand(String fullName, String email, String career, String password) {
    public static RegistrationCommand validate(String fullName, String email, String career, String password) {
        var errors=new LinkedHashMap<String,String>();
        String name=fullName==null?"":fullName.trim();
        String address=normalizeEmail(email);
        String study=career==null?"":career.trim();
        if(name.length()<3 || name.length()>200) errors.put("fullName","Full name must contain 3 to 200 characters");
        if(!isInstitutional(address)) errors.put("email","An institutional @uce.edu.ec email is required");
        if(study.length()<2 || study.length()>160) errors.put("career","Career must contain 2 to 160 characters");
        if(password==null || password.length()<8 || password.length()>128) errors.put("password","Password must contain 8 to 128 characters");
        if(!errors.isEmpty()) throw new RegistrationFailure(400,"Invalid registration data",errors);
        return new RegistrationCommand(name,address,study,password);
    }
    static String normalizeEmail(String email) {
        return email==null?"":email.trim().toLowerCase(Locale.ROOT);
    }
    static boolean isInstitutional(String address) {
        return address.length()<=254 && address.matches("[a-z0-9][a-z0-9._%+\\-]*@uce\\.edu\\.ec");
    }
    @Override public String toString() { return "RegistrationCommand[credentials redacted]"; }
}
