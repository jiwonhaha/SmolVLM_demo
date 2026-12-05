"""Create a certificate for the Mac's LAN address. The issuer key stays in memory."""
import ipaddress
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import ExtendedKeyUsageOID, NameOID


def prepare(address):
    ip = ipaddress.ip_address(address)
    directory = Path(".cache/live-tls") / str(ip)
    directory.mkdir(parents=True, exist_ok=True, mode=0o700)
    key_path = directory / "server.key"
    cert_path = directory / "server.pem"
    ca_path = directory / "Camera-Live-CA.cer"
    now = datetime.now(timezone.utc)
    if all(path.exists() for path in (key_path, cert_path, ca_path)):
        old = x509.load_pem_x509_certificate(cert_path.read_bytes())
        if old.not_valid_after_utc > now + timedelta(days=1):
            return directory

    ca_key = ec.generate_private_key(ec.SECP256R1())
    key = ec.generate_private_key(ec.SECP256R1())
    issuer = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, f"Camera Live {ip}")])
    subject = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, str(ip))])

    def builder(name, public_key, days):
        return (x509.CertificateBuilder().subject_name(name).issuer_name(issuer)
                .public_key(public_key).serial_number(x509.random_serial_number())
                .not_valid_before(now - timedelta(hours=1)).not_valid_after(now + timedelta(days=days)))

    ca = (builder(issuer, ca_key.public_key(), 365)
          .add_extension(x509.BasicConstraints(ca=True, path_length=0), critical=True)
          .add_extension(x509.KeyUsage(False, False, False, False, False, True, True, False, False), critical=True)
          .add_extension(x509.SubjectKeyIdentifier.from_public_key(ca_key.public_key()), critical=False)
          .sign(ca_key, hashes.SHA256()))
    cert = (builder(subject, key.public_key(), 180)
            .add_extension(x509.SubjectAlternativeName([x509.IPAddress(ip)]), critical=False)
            .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
            .add_extension(x509.ExtendedKeyUsage([ExtendedKeyUsageOID.SERVER_AUTH]), critical=False)
            .add_extension(x509.AuthorityKeyIdentifier.from_issuer_public_key(ca_key.public_key()), critical=False)
            .sign(ca_key, hashes.SHA256()))
    key_path.write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                                            serialization.NoEncryption()))
    ca_path.write_bytes(ca.public_bytes(serialization.Encoding.DER))
    cert_path.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    return directory


if __name__ == "__main__":
    os.umask(0o077)
    print(prepare(sys.argv[1]))
